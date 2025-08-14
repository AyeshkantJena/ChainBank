-- Create transactions table and balance tracking
-- Migration: 20250108000002_create_transactions_table.sql

-- Add balance column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS balance_inr decimal(15,2) DEFAULT 0.00,
ADD COLUMN IF NOT EXISTS balance_btc decimal(18,8) DEFAULT 0.00000000;

-- Create transactions table
CREATE TABLE IF NOT EXISTS public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id text UNIQUE NOT NULL,
  sender_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_account_number text NOT NULL,
  receiver_account_number text NOT NULL,
  amount decimal(15,2) NOT NULL,
  currency text NOT NULL CHECK (currency IN ('INR', 'BTC')),
  btc_amount decimal(18,8),
  exchange_rate decimal(15,8),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'expired', 'completed', 'failed')),
  transaction_type text NOT NULL CHECK (transaction_type IN ('transfer', 'deposit', 'withdrawal')),
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  rejected_at timestamptz,
  completed_at timestamptz,
  notes text,
  metadata jsonb
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS transactions_sender_id_idx ON public.transactions(sender_id);
CREATE INDEX IF NOT EXISTS transactions_receiver_id_idx ON public.transactions(receiver_id);
CREATE INDEX IF NOT EXISTS transactions_status_idx ON public.transactions(status);
CREATE INDEX IF NOT EXISTS transactions_created_at_idx ON public.transactions(created_at);
CREATE INDEX IF NOT EXISTS transactions_expires_at_idx ON public.transactions(expires_at);
CREATE INDEX IF NOT EXISTS transactions_transaction_id_idx ON public.transactions(transaction_id);

-- Enable RLS on transactions table
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- RLS policies for transactions
CREATE POLICY "Users can view own transactions"
  ON public.transactions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Users can create transactions"
  ON public.transactions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Users can update own transactions"
  ON public.transactions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = receiver_id)
  WITH CHECK (auth.uid() = receiver_id);

-- Function to generate unique transaction ID
CREATE OR REPLACE FUNCTION generate_transaction_id()
RETURNS text AS $$
DECLARE
  new_id text;
  counter integer := 0;
BEGIN
  LOOP
    -- Generate a 16-character alphanumeric ID
    new_id := upper(substring(md5(random()::text || clock_timestamp()::text) from 1 for 16));
    
    -- Check if it already exists
    IF NOT EXISTS (SELECT 1 FROM public.transactions WHERE transaction_id = new_id) THEN
      RETURN new_id;
    END IF;
    
    counter := counter + 1;
    IF counter > 100 THEN
      RAISE EXCEPTION 'Could not generate unique transaction ID after 100 attempts';
    END IF;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

-- Function to process transaction acceptance
CREATE OR REPLACE FUNCTION process_transaction_acceptance(transaction_uuid uuid)
RETURNS boolean AS $$
DECLARE
  transaction_record public.transactions%ROWTYPE;
  sender_profile public.profiles%ROWTYPE;
  receiver_profile public.profiles%ROWTYPE;
BEGIN
  -- Get transaction details
  SELECT * INTO transaction_record 
  FROM public.transactions 
  WHERE id = transaction_uuid AND status = 'pending';
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaction not found or not pending';
  END IF;
  
  -- Check if transaction has expired
  IF transaction_record.expires_at < now() THEN
    UPDATE public.transactions 
    SET status = 'expired', completed_at = now()
    WHERE id = transaction_uuid;
    RETURN false;
  END IF;
  
  -- Get sender and receiver profiles
  SELECT * INTO sender_profile FROM public.profiles WHERE id = transaction_record.sender_id;
  SELECT * INTO receiver_profile FROM public.profiles WHERE id = transaction_record.receiver_id;
  
  -- Check sender balance
  IF transaction_record.currency = 'INR' THEN
    IF sender_profile.balance_inr < transaction_record.amount THEN
      UPDATE public.transactions 
      SET status = 'failed', completed_at = now(), notes = 'Insufficient INR balance'
      WHERE id = transaction_uuid;
      RETURN false;
    END IF;
  ELSIF transaction_record.currency = 'BTC' THEN
    IF sender_profile.balance_btc < transaction_record.btc_amount THEN
      UPDATE public.transactions 
      SET status = 'failed', completed_at = now(), notes = 'Insufficient BTC balance'
      WHERE id = transaction_uuid;
      RETURN false;
    END IF;
  END IF;
  
  -- Process the transfer
  BEGIN
    -- Update balances
    IF transaction_record.currency = 'INR' THEN
      UPDATE public.profiles 
      SET balance_inr = balance_inr - transaction_record.amount
      WHERE id = transaction_record.sender_id;
      
      UPDATE public.profiles 
      SET balance_inr = balance_inr + transaction_record.amount
      WHERE id = transaction_record.receiver_id;
    ELSIF transaction_record.currency = 'BTC' THEN
      UPDATE public.profiles 
      SET balance_btc = balance_btc - transaction_record.btc_amount
      WHERE id = transaction_record.sender_id;
      
      UPDATE public.profiles 
      SET balance_btc = balance_btc + transaction_record.btc_amount
      WHERE id = transaction_record.receiver_id;
    END IF;
    
    -- Update transaction status
    UPDATE public.transactions 
    SET status = 'completed', accepted_at = now(), completed_at = now()
    WHERE id = transaction_uuid;
    
    RETURN true;
  EXCEPTION
    WHEN OTHERS THEN
      -- Rollback transaction status
      UPDATE public.transactions 
      SET status = 'failed', completed_at = now(), notes = 'Transaction processing failed'
      WHERE id = transaction_uuid;
      RETURN false;
  END;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to process transaction rejection
CREATE OR REPLACE FUNCTION process_transaction_rejection(transaction_uuid uuid)
RETURNS boolean AS $$
BEGIN
  UPDATE public.transactions 
  SET status = 'rejected', rejected_at = now(), completed_at = now()
  WHERE id = transaction_uuid AND status = 'pending';
  
  RETURN FOUND;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to clean up expired transactions (run periodically)
CREATE OR REPLACE FUNCTION cleanup_expired_transactions()
RETURNS integer AS $$
DECLARE
  affected_rows integer;
BEGIN
  UPDATE public.transactions 
  SET status = 'expired', completed_at = now()
  WHERE status = 'pending' AND expires_at < now();
  
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  RETURN affected_rows;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Add comments for documentation
COMMENT ON TABLE public.transactions IS 'Stores all financial transactions between users';
COMMENT ON COLUMN public.transactions.transaction_id IS 'Unique 16-character alphanumeric transaction identifier';
COMMENT ON COLUMN public.transactions.status IS 'Transaction status: pending, accepted, rejected, expired, completed, failed';
COMMENT ON COLUMN public.transactions.expires_at IS 'Timestamp when the transaction expires (20 minutes from creation)';
COMMENT ON COLUMN public.transactions.btc_amount IS 'BTC amount after conversion (if sending INR)';
COMMENT ON COLUMN public.transactions.exchange_rate IS 'Exchange rate used for conversion';

