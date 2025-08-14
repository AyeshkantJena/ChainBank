import { supabase } from './supabase';

export interface Transaction {
  id: string;
  transaction_id: string;
  sender_id: string;
  receiver_id: string;
  sender_account_number: string;
  receiver_account_number: string;
  amount: number;
  currency: 'INR' | 'BTC';
  btc_amount?: number;
  exchange_rate?: number;
  status: 'pending' | 'accepted' | 'rejected' | 'expired' | 'completed' | 'failed';
  transaction_type: 'transfer' | 'deposit' | 'withdrawal';
  created_at: string;
  expires_at: string;
  accepted_at?: string;
  rejected_at?: string;
  completed_at?: string;
  notes?: string;
  metadata?: any;
}

export interface TransferRequest {
  receiver_account_number: string;
  amount: number;
  currency: 'INR' | 'BTC';
  notes?: string;
}

export interface TransferResult {
  success: boolean;
  transaction?: Transaction;
  error?: string;
}

export interface Balance {
  inr: number;
  btc: number;
}

// Get current BTC to INR exchange rate (simplified - in real app, use a real API)
const getBTCExchangeRate = async (): Promise<number> => {
  // In a real application, you would fetch this from a cryptocurrency API
  // For now, using a mock rate of 1 BTC = 4,500,000 INR
  return 4500000;
};

// Get user balance
export const getUserBalance = async (userId: string): Promise<Balance | null> => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('balance_inr, balance_btc')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('Error fetching balance:', error);
      return null;
    }

    return {
      inr: parseFloat(data.balance_inr || '0'),
      btc: parseFloat(data.balance_btc || '0')
    };
  } catch (error) {
    console.error('Exception fetching balance:', error);
    return null;
  }
};

// Find user by account number
export const findUserByAccountNumber = async (accountNumber: string) => {
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, email, account_number')
      .eq('account_number', accountNumber)
      .single();

    if (error) {
      console.error('Error finding user:', error);
      return null;
    }

    return data;
  } catch (error) {
    console.error('Exception finding user:', error);
    return null;
  }
};

// Create a new transfer
export const createTransfer = async (
  senderId: string,
  transferRequest: TransferRequest
): Promise<TransferResult> => {
  try {
    console.log('Creating transfer:', { senderId, transferRequest });

    // Find receiver by account number
    const receiver = await findUserByAccountNumber(transferRequest.receiver_account_number);
    if (!receiver) {
      return {
        success: false,
        error: 'Receiver account not found'
      };
    }

    // Check if sender is trying to send to themselves
    if (receiver.id === senderId) {
      return {
        success: false,
        error: 'Cannot send money to yourself'
      };
    }

    // Get sender's current balance
    const senderBalance = await getUserBalance(senderId);
    if (!senderBalance) {
      return {
        success: false,
        error: 'Unable to fetch sender balance'
      };
    }

    // Check if sender has sufficient balance
    if (transferRequest.currency === 'INR') {
      if (senderBalance.inr < transferRequest.amount) {
        return {
          success: false,
          error: `Insufficient INR balance. Available: ₹${senderBalance.inr.toFixed(2)}`
        };
      }
    } else if (transferRequest.currency === 'BTC') {
      if (senderBalance.btc < transferRequest.amount) {
        return {
          success: false,
          error: `Insufficient BTC balance. Available: ${senderBalance.btc.toFixed(8)} BTC`
        };
      }
    }

    // Calculate BTC amount and exchange rate if sending INR
    let btcAmount: number | undefined;
    let exchangeRate: number | undefined;

    if (transferRequest.currency === 'INR') {
      exchangeRate = await getBTCExchangeRate();
      btcAmount = transferRequest.amount / exchangeRate;
    }

    // Calculate expiration time (20 minutes from now)
    const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();

    // Create the transaction
    const { data: transaction, error } = await supabase
      .from('transactions')
      .insert([
        {
          transaction_id: `TXN${Date.now()}${Math.random().toString(36).substr(2, 8).toUpperCase()}`,
          sender_id: senderId,
          receiver_id: receiver.id,
          sender_account_number: (await findUserByAccountNumber(transferRequest.receiver_account_number))?.account_number || '',
          receiver_account_number: transferRequest.receiver_account_number,
          amount: transferRequest.amount,
          currency: transferRequest.currency,
          btc_amount: btcAmount,
          exchange_rate: exchangeRate,
          transaction_type: 'transfer',
          expires_at: expiresAt,
          notes: transferRequest.notes
        }
      ])
      .select()
      .single();

    if (error) {
      console.error('Error creating transaction:', error);
      return {
        success: false,
        error: 'Failed to create transaction'
      };
    }

    console.log('Transaction created successfully:', transaction);

    return {
      success: true,
      transaction: transaction as Transaction
    };

  } catch (error) {
    console.error('Exception creating transfer:', error);
    return {
      success: false,
      error: 'An unexpected error occurred'
    };
  }
};

// Accept a pending transaction
export const acceptTransaction = async (transactionId: string, receiverId: string): Promise<TransferResult> => {
  try {
    console.log('Accepting transaction:', transactionId);

    // Call the database function to process acceptance
    const { data, error } = await supabase.rpc('process_transaction_acceptance', {
      transaction_uuid: transactionId
    });

    if (error) {
      console.error('Error accepting transaction:', error);
      return {
        success: false,
        error: 'Failed to accept transaction'
      };
    }

    // Get updated transaction details
    const { data: transaction, error: fetchError } = await supabase
      .from('transactions')
      .select('*')
      .eq('id', transactionId)
      .single();

    if (fetchError) {
      console.error('Error fetching updated transaction:', fetchError);
      return {
        success: false,
        error: 'Transaction accepted but failed to fetch details'
      };
    }

    return {
      success: true,
      transaction: transaction as Transaction
    };

  } catch (error) {
    console.error('Exception accepting transaction:', error);
    return {
      success: false,
      error: 'An unexpected error occurred'
    };
  }
};

// Reject a pending transaction
export const rejectTransaction = async (transactionId: string, receiverId: string): Promise<TransferResult> => {
  try {
    console.log('Rejecting transaction:', transactionId);

    // Call the database function to process rejection
    const { data, error } = await supabase.rpc('process_transaction_rejection', {
      transaction_uuid: transactionId
    });

    if (error) {
      console.error('Error rejecting transaction:', error);
      return {
        success: false,
        error: 'Failed to reject transaction'
      };
    }

    // Get updated transaction details
    const { data: transaction, error: fetchError } = await supabase
      .from('transactions')
      .select('*')
      .eq('id', transactionId)
      .single();

    if (fetchError) {
      console.error('Error fetching updated transaction:', fetchError);
      return {
        success: false,
        error: 'Transaction rejected but failed to fetch details'
      };
    }

    return {
      success: true,
      transaction: transaction as Transaction
    };

  } catch (error) {
    console.error('Exception rejecting transaction:', error);
    return {
      success: false,
      error: 'An unexpected error occurred'
    };
  }
};

// Get user's transactions (both sent and received)
export const getUserTransactions = async (userId: string): Promise<Transaction[]> => {
  try {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching transactions:', error);
      return [];
    }

    return data as Transaction[];
  } catch (error) {
    console.error('Exception fetching transactions:', error);
    return [];
  }
};

// Get pending transactions for a user (as receiver)
export const getPendingTransactions = async (userId: string): Promise<Transaction[]> => {
  try {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('receiver_id', userId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching pending transactions:', error);
      return [];
    }

    return data as Transaction[];
  } catch (error) {
    console.error('Exception fetching pending transactions:', error);
    return [];
  }
};

// Get transaction by ID
export const getTransactionById = async (transactionId: string): Promise<Transaction | null> => {
  try {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('id', transactionId)
      .single();

    if (error) {
      console.error('Error fetching transaction:', error);
      return null;
    }

    return data as Transaction;
  } catch (error) {
    console.error('Exception fetching transaction:', error);
    return null;
  }
};

// Generate transaction receipt for download
export const generateTransactionReceipt = (transaction: Transaction, senderName: string, receiverName: string): string => {
  const receipt = `
TRANSACTION RECEIPT
==================

Transaction ID: ${transaction.transaction_id}
Date: ${new Date(transaction.created_at).toLocaleString()}
Status: ${transaction.status.toUpperCase()}

SENDER DETAILS:
Account Number: ${transaction.sender_account_number}
Name: ${senderName}

RECEIVER DETAILS:
Account Number: ${transaction.receiver_account_number}
Name: ${receiverName}

TRANSACTION DETAILS:
Amount: ${transaction.amount} ${transaction.currency}
${transaction.btc_amount ? `BTC Amount: ${transaction.btc_amount.toFixed(8)} BTC` : ''}
${transaction.exchange_rate ? `Exchange Rate: 1 BTC = ₹${transaction.exchange_rate.toLocaleString()}` : ''}

TIMESTAMPS:
Created: ${new Date(transaction.created_at).toLocaleString()}
Expires: ${new Date(transaction.expires_at).toLocaleString()}
${transaction.accepted_at ? `Accepted: ${new Date(transaction.accepted_at).toLocaleString()}` : ''}
${transaction.rejected_at ? `Rejected: ${new Date(transaction.rejected_at).toLocaleString()}` : ''}
${transaction.completed_at ? `Completed: ${new Date(transaction.completed_at).toLocaleString()}` : ''}

${transaction.notes ? `Notes: ${transaction.notes}` : ''}

This is a computer-generated receipt.
  `.trim();

  return receipt;
};

// Add initial balance for testing (admin function)
export const addInitialBalance = async (userId: string, inrAmount: number = 10000, btcAmount: number = 0.001): Promise<boolean> => {
  try {
    const { error } = await supabase
      .from('profiles')
      .update({
        balance_inr: inrAmount,
        balance_btc: btcAmount
      })
      .eq('id', userId);

    if (error) {
      console.error('Error adding initial balance:', error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('Exception adding initial balance:', error);
    return false;
  }
};

// Download transaction receipt
export const downloadTransactionReceipt = (transaction: Transaction, senderName: string, receiverName: string) => {
  const receipt = generateTransactionReceipt(transaction, senderName, receiverName);
  const blob = new Blob([receipt], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `transaction-${transaction.transaction_id}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};
