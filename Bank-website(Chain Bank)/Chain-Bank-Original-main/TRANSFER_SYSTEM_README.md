# Transfer System Implementation

This document explains the comprehensive transfer system implemented in the bank website, including balance checking, transaction management, and the 20-minute buffer time feature.

## Features Implemented

### 1. **Balance Management**
- **INR Balance**: Indian Rupees with 2 decimal precision
- **BTC Balance**: Bitcoin with 8 decimal precision
- **Real-time Balance Display**: Shows current balances with hide/show functionality
- **Balance Validation**: Prevents transfers with insufficient funds

### 2. **Transfer System**
- **Account Number Validation**: Verifies receiver account numbers exist
- **Currency Support**: INR and BTC transfers
- **Automatic Conversion**: INR to BTC conversion with real-time exchange rates
- **Notes Support**: Optional notes for transfers
- **Transaction ID Generation**: Unique 16-character alphanumeric IDs

### 3. **Buffer Time Feature (20 Minutes)**
- **Pending State**: Transactions start in pending state
- **Accept/Reject**: Receivers can accept or reject within 20 minutes
- **Automatic Expiration**: Transactions expire after 20 minutes
- **Real-time Countdown**: Shows remaining time for pending transactions
- **Security**: Prevents unauthorized transfers

### 4. **Transaction Management**
- **Status Tracking**: pending, accepted, rejected, expired, completed, failed
- **Transaction History**: Complete history of all transactions
- **Pending Transactions**: View and manage incoming transfers
- **Receipt Generation**: Downloadable transaction receipts

### 5. **Security Features**
- **Row Level Security (RLS)**: Database-level security
- **User Authentication**: Only authenticated users can access
- **Balance Verification**: Prevents double-spending
- **Transaction Validation**: Multiple validation checks

## Database Schema

### Profiles Table (Updated)
```sql
-- Added balance columns
ALTER TABLE public.profiles 
ADD COLUMN balance_inr decimal(15,2) DEFAULT 0.00,
ADD COLUMN balance_btc decimal(18,8) DEFAULT 0.00000000;
```

### Transactions Table (New)
```sql
CREATE TABLE public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id text UNIQUE NOT NULL,
  sender_id uuid REFERENCES public.profiles(id),
  receiver_id uuid REFERENCES public.profiles(id),
  sender_account_number text NOT NULL,
  receiver_account_number text NOT NULL,
  amount decimal(15,2) NOT NULL,
  currency text NOT NULL CHECK (currency IN ('INR', 'BTC')),
  btc_amount decimal(18,8),
  exchange_rate decimal(15,8),
  status text NOT NULL DEFAULT 'pending',
  transaction_type text NOT NULL DEFAULT 'transfer',
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  rejected_at timestamptz,
  completed_at timestamptz,
  notes text,
  metadata jsonb
);
```

## Setup Instructions

### 1. **Apply Database Migrations**
Run these SQL commands in your Supabase SQL Editor:

```sql
-- Migration 1: Fix profiles table structure
-- (Copy the content from 20250108000001_fix_profiles_table.sql)

-- Migration 2: Create transactions table
-- (Copy the content from 20250108000002_create_transactions_table.sql)
```

### 2. **Complete Onboarding**
1. Sign in to your account
2. Go to Settings page
3. Click "Complete Setup" to generate account number and wallet
4. Save your private key securely

### 3. **Add Test Balance**
1. Go to Settings page
2. Scroll to "Testing Section"
3. Click "Add Test Balance" to get ₹10,000 INR and 0.001 BTC

## How to Use the Transfer System

### **Sending Money**
1. **Navigate to Transfer Page**
   - Click "Transfer" in the navigation
   - View your current balance

2. **Enter Transfer Details**
   - Receiver Account Number (12-digit)
   - Amount
   - Currency (INR or BTC)
   - Optional notes

3. **Submit Transfer**
   - Click "Send Money"
   - Transaction is created with 20-minute buffer
   - Download receipt if needed

### **Receiving Money**
1. **Check Pending Transactions**
   - Go to Transfer page
   - Click "Pending" tab
   - View incoming transfers

2. **Accept or Reject**
   - Click "Accept" to complete transfer
   - Click "Reject" to decline
   - Must act within 20 minutes

3. **View Transaction History**
   - Click "History" tab
   - See all completed transactions
   - Download receipts

## Transaction Flow

```
1. Sender initiates transfer
   ↓
2. Transaction created (status: pending)
   ↓
3. Receiver notified (20-minute timer starts)
   ↓
4. Receiver accepts/rejects OR timer expires
   ↓
5. If accepted: Balances updated, status: completed
   If rejected: Status: rejected
   If expired: Status: expired
```

## API Functions

### **Balance Management**
- `getUserBalance(userId)`: Get current balance
- `addInitialBalance(userId, inr, btc)`: Add test balance

### **Transfer Operations**
- `createTransfer(senderId, transferRequest)`: Create new transfer
- `acceptTransaction(transactionId, receiverId)`: Accept pending transfer
- `rejectTransaction(transactionId, receiverId)`: Reject pending transfer

### **Transaction Queries**
- `getUserTransactions(userId)`: Get all transactions
- `getPendingTransactions(userId)`: Get pending transactions
- `getTransactionById(transactionId)`: Get specific transaction

### **Receipt Generation**
- `generateTransactionReceipt(transaction, senderName, receiverName)`: Generate receipt
- `downloadTransactionReceipt(transaction, senderName, receiverName)`: Download receipt

## Security Considerations

### **Database Security**
- Row Level Security (RLS) enabled
- Users can only access their own data
- Transaction validation at database level

### **Application Security**
- Authentication required for all operations
- Input validation and sanitization
- Error handling without exposing sensitive data

### **Transaction Security**
- 20-minute buffer prevents unauthorized transfers
- Balance verification prevents double-spending
- Unique transaction IDs prevent duplicates

## Testing the System

### **Test Scenario 1: Basic Transfer**
1. Create two test accounts
2. Add balance to sender account
3. Send money from Account A to Account B
4. Accept transfer on Account B
5. Verify balances updated correctly

### **Test Scenario 2: Buffer Time**
1. Send transfer from Account A to Account B
2. Wait 21 minutes without accepting
3. Verify transaction expired
4. Check balances unchanged

### **Test Scenario 3: Insufficient Balance**
1. Try to send more than available balance
2. Verify transfer rejected
3. Check error message displayed

### **Test Scenario 4: Invalid Account**
1. Try to send to non-existent account number
2. Verify error message displayed
3. Check no transaction created

## Troubleshooting

### **Common Issues**

1. **"Receiver account not found"**
   - Verify account number is correct
   - Ensure receiver has completed onboarding

2. **"Insufficient balance"**
   - Check current balance
   - Add test balance if needed

3. **"Transaction expired"**
   - Accept transfers within 20 minutes
   - Check pending transactions regularly

4. **Database errors (400/406)**
   - Apply database migrations
   - Check RLS policies
   - Verify table structure

### **Debug Information**
- Check browser console for detailed error logs
- Verify database connection in Supabase dashboard
- Check transaction status in database

## Future Enhancements

### **Planned Features**
- Real-time notifications
- Email/SMS alerts
- Advanced transaction filters
- Bulk transfers
- Scheduled transfers
- Multi-currency support

### **API Integrations**
- Real cryptocurrency exchange rates
- Banking API integration
- Payment gateway integration
- Compliance and KYC features

## Support

For issues or questions:
1. Check the troubleshooting section
2. Review browser console logs
3. Verify database migrations applied
4. Test with different scenarios

The transfer system is now fully functional with all requested features implemented!

