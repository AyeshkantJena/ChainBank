import React, { useState, useEffect } from 'react';
import { 
  Send, 
  ArrowRight, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Download, 
  RefreshCw, 
  AlertTriangle,
  DollarSign,
  Bitcoin,
  User,
  FileText,
  Eye,
  EyeOff
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { 
  createTransfer, 
  getUserBalance, 
  findUserByAccountNumber,
  getUserTransactions,
  getPendingTransactions,
  acceptTransaction,
  rejectTransaction,
  downloadTransactionReceipt,
  Transaction,
  TransferRequest,
  Balance
} from '../lib/transactions';

const TransferPage = () => {
  const { user, profile } = useAuth();
  const [balance, setBalance] = useState<Balance | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [pendingTransactions, setPendingTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  // Transfer form state
  const [receiverAccountNumber, setReceiverAccountNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<'INR' | 'BTC'>('INR');
  const [notes, setNotes] = useState('');
  const [receiverInfo, setReceiverInfo] = useState<any>(null);
  const [showReceiverInfo, setShowReceiverInfo] = useState(false);
  
  // Transaction details state
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [showTransactionDetails, setShowTransactionDetails] = useState(false);
  
  // UI state
  const [activeTab, setActiveTab] = useState<'transfer' | 'pending' | 'history'>('transfer');
  const [showBalance, setShowBalance] = useState(true);

  // Load initial data
  useEffect(() => {
    if (user) {
      loadData();
    }
  }, [user]);

  const loadData = async () => {
    if (!user) return;
    
    setLoading(true);
    setError(null);
    
    try {
      // Load balance
      const userBalance = await getUserBalance(user.id);
      setBalance(userBalance);
      
      // Load transactions
      const userTransactions = await getUserTransactions(user.id);
      setTransactions(userTransactions);
      
      // Load pending transactions
      const pending = await getPendingTransactions(user.id);
      setPendingTransactions(pending);
      
    } catch (err) {
      setError('Failed to load data');
      console.error('Error loading data:', err);
    } finally {
      setLoading(false);
    }
  };

  // Check receiver account number
  const checkReceiverAccount = async () => {
    if (!receiverAccountNumber.trim()) {
      setReceiverInfo(null);
      return;
    }

    try {
      const receiver = await findUserByAccountNumber(receiverAccountNumber.trim());
      setReceiverInfo(receiver);
      setShowReceiverInfo(true);
    } catch (err) {
      setReceiverInfo(null);
      setShowReceiverInfo(false);
    }
  };

  useEffect(() => {
    const timeoutId = setTimeout(checkReceiverAccount, 500);
    return () => clearTimeout(timeoutId);
  }, [receiverAccountNumber]);

  // Handle transfer submission
  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!user || !receiverInfo) {
      setError('Please enter a valid receiver account number');
      return;
    }

    const transferAmount = parseFloat(amount);
    if (isNaN(transferAmount) || transferAmount <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const transferRequest: TransferRequest = {
        receiver_account_number: receiverAccountNumber.trim(),
        amount: transferAmount,
        currency,
        notes: notes.trim() || undefined
      };

      const result = await createTransfer(user.id, transferRequest);

      if (result.success && result.transaction) {
        setSuccess(`Transfer initiated successfully! Transaction ID: ${result.transaction.transaction_id}`);
        
        // Reset form
        setReceiverAccountNumber('');
        setAmount('');
        setNotes('');
        setReceiverInfo(null);
        setShowReceiverInfo(false);
        
        // Reload data
        await loadData();
        
        // Show transaction details
        setSelectedTransaction(result.transaction);
        setShowTransactionDetails(true);
      } else {
        setError(result.error || 'Transfer failed');
      }
    } catch (err) {
      setError('An unexpected error occurred');
      console.error('Transfer error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Handle transaction acceptance
  const handleAcceptTransaction = async (transaction: Transaction) => {
    if (!user) return;

    setLoading(true);
    setError(null);

    try {
      const result = await acceptTransaction(transaction.id, user.id);
      
      if (result.success) {
        setSuccess('Transaction accepted successfully!');
        await loadData();
      } else {
        setError(result.error || 'Failed to accept transaction');
      }
    } catch (err) {
      setError('An unexpected error occurred');
      console.error('Accept transaction error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Handle transaction rejection
  const handleRejectTransaction = async (transaction: Transaction) => {
    if (!user) return;

    setLoading(true);
    setError(null);

    try {
      const result = await rejectTransaction(transaction.id, user.id);
      
      if (result.success) {
        setSuccess('Transaction rejected successfully!');
        await loadData();
      } else {
        setError(result.error || 'Failed to reject transaction');
      }
    } catch (err) {
      setError('An unexpected error occurred');
      console.error('Reject transaction error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Download transaction receipt
  const handleDownloadReceipt = async (transaction: Transaction) => {
    try {
      // Get sender and receiver names
      const sender = await findUserByAccountNumber(transaction.sender_account_number);
      const receiver = await findUserByAccountNumber(transaction.receiver_account_number);
      
      downloadTransactionReceipt(
        transaction,
        sender?.full_name || 'Unknown',
        receiver?.full_name || 'Unknown'
      );
    } catch (err) {
      setError('Failed to download receipt');
      console.error('Download receipt error:', err);
    }
  };

  // Get status color and icon
  const getStatusInfo = (status: string) => {
    switch (status) {
      case 'pending':
        return { color: 'text-yellow-600', bg: 'bg-yellow-100', icon: <Clock className="h-4 w-4" /> };
      case 'completed':
        return { color: 'text-green-600', bg: 'bg-green-100', icon: <CheckCircle className="h-4 w-4" /> };
      case 'rejected':
        return { color: 'text-red-600', bg: 'bg-red-100', icon: <XCircle className="h-4 w-4" /> };
      case 'expired':
        return { color: 'text-gray-600', bg: 'bg-gray-100', icon: <Clock className="h-4 w-4" /> };
      case 'failed':
        return { color: 'text-red-600', bg: 'bg-red-100', icon: <XCircle className="h-4 w-4" /> };
      default:
        return { color: 'text-gray-600', bg: 'bg-gray-100', icon: <Clock className="h-4 w-4" /> };
    }
  };

  // Format currency
  const formatCurrency = (amount: number, currency: string) => {
    if (currency === 'INR') {
      return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    } else {
      return `${amount.toFixed(8)} BTC`;
    }
  };

  // Calculate time remaining
  const getTimeRemaining = (expiresAt: string) => {
    const now = new Date().getTime();
    const expires = new Date(expiresAt).getTime();
    const diff = expires - now;
    
    if (diff <= 0) return 'Expired';
    
    const minutes = Math.floor(diff / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
    
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  if (!user) {
    return (
      <div className="max-w-4xl mx-auto py-8 px-4">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Please Sign In</h1>
          <p className="text-gray-600">You need to be signed in to access transfers.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto py-8 px-4">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Transfer Money</h1>
        <p className="text-gray-600">Send money securely with 20-minute buffer time</p>
      </div>

      {/* Balance Card */}
      {balance && (
        <div className="bg-white rounded-lg shadow-md p-6 mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 mb-2">Your Balance</h2>
              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <DollarSign className="h-5 w-5 text-green-600" />
                  <span className="text-gray-700">INR: {showBalance ? formatCurrency(balance.inr, 'INR') : '••••••'}</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Bitcoin className="h-5 w-5 text-orange-600" />
                  <span className="text-gray-700">BTC: {showBalance ? formatCurrency(balance.btc, 'BTC') : '••••••'}</span>
                </div>
              </div>
            </div>
            <div className="flex space-x-2">
              <button
                onClick={() => setShowBalance(!showBalance)}
                className="p-2 text-gray-500 hover:text-gray-700 transition-colors"
              >
                {showBalance ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
              <button
                onClick={loadData}
                disabled={loading}
                className="p-2 text-gray-500 hover:text-gray-700 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error/Success Messages */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="h-5 w-5 text-red-600" />
            <span className="text-red-800">{error}</span>
          </div>
        </div>
      )}

      {success && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
          <div className="flex items-center space-x-2">
            <CheckCircle className="h-5 w-5 text-green-600" />
            <span className="text-green-800">{success}</span>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex space-x-1 bg-gray-100 rounded-lg p-1 mb-6">
        <button
          onClick={() => setActiveTab('transfer')}
          className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'transfer'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Send Money
        </button>
        <button
          onClick={() => setActiveTab('pending')}
          className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'pending'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Pending ({pendingTransactions.length})
        </button>
        <button
          onClick={() => setActiveTab('history')}
          className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
            activeTab === 'history'
              ? 'bg-white text-gray-900 shadow-sm'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          History
        </button>
      </div>

      {/* Transfer Form */}
      {activeTab === 'transfer' && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Send Money</h2>
          
          <form onSubmit={handleTransfer} className="space-y-6">
            {/* Receiver Account Number */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Receiver Account Number
              </label>
              <input
                type="text"
                value={receiverAccountNumber}
                onChange={(e) => setReceiverAccountNumber(e.target.value)}
                placeholder="Enter 12-digit account number"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                required
              />
              
              {/* Receiver Info */}
              {showReceiverInfo && receiverInfo && (
                <div className="mt-2 p-3 bg-green-50 border border-green-200 rounded-md">
                  <div className="flex items-center space-x-2">
                    <User className="h-4 w-4 text-green-600" />
                    <span className="text-green-800">
                      {receiverInfo.full_name || 'User'} ({receiverInfo.email})
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Amount and Currency */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Amount
                </label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  step="0.01"
                  min="0"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  required
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as 'INR' | 'BTC')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                >
                  <option value="INR">INR (Indian Rupees)</option>
                  <option value="BTC">BTC (Bitcoin)</option>
                </select>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Notes (Optional)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add a note for the receiver..."
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading || !receiverInfo}
              className="w-full bg-indigo-600 text-white py-3 px-4 rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center space-x-2"
            >
              {loading ? (
                <RefreshCw className="h-5 w-5 animate-spin" />
              ) : (
                <Send className="h-5 w-5" />
              )}
              <span>{loading ? 'Processing...' : 'Send Money'}</span>
            </button>
          </form>
        </div>
      )}

      {/* Pending Transactions */}
      {activeTab === 'pending' && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Pending Transactions</h2>
          
          {pendingTransactions.length === 0 ? (
            <div className="text-center py-8">
              <Clock className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">No pending transactions</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingTransactions.map((transaction) => {
                const statusInfo = getStatusInfo(transaction.status);
                const timeRemaining = getTimeRemaining(transaction.expires_at);
                
                return (
                  <div key={transaction.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-2">
                        {statusInfo.icon}
                        <span className={`text-sm font-medium ${statusInfo.color}`}>
                          Pending - {timeRemaining} remaining
                        </span>
                      </div>
                      <span className="text-sm text-gray-500">
                        {transaction.transaction_id}
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                      <div>
                        <p className="text-sm text-gray-600">From</p>
                        <p className="font-medium">{transaction.sender_account_number}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Amount</p>
                        <p className="font-medium">{formatCurrency(transaction.amount, transaction.currency)}</p>
                        {transaction.btc_amount && (
                          <p className="text-sm text-gray-500">
                            ({formatCurrency(transaction.btc_amount, 'BTC')})
                          </p>
                        )}
                      </div>
                    </div>
                    
                    {transaction.notes && (
                      <div className="mb-4">
                        <p className="text-sm text-gray-600">Notes</p>
                        <p className="text-sm">{transaction.notes}</p>
                      </div>
                    )}
                    
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleAcceptTransaction(transaction)}
                        disabled={loading}
                        className="flex-1 bg-green-600 text-white py-2 px-4 rounded-md hover:bg-green-700 disabled:opacity-50 transition-colors flex items-center justify-center space-x-2"
                      >
                        <CheckCircle className="h-4 w-4" />
                        <span>Accept</span>
                      </button>
                      <button
                        onClick={() => handleRejectTransaction(transaction)}
                        disabled={loading}
                        className="flex-1 bg-red-600 text-white py-2 px-4 rounded-md hover:bg-red-700 disabled:opacity-50 transition-colors flex items-center justify-center space-x-2"
                      >
                        <XCircle className="h-4 w-4" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Transaction History */}
      {activeTab === 'history' && (
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-6">Transaction History</h2>
          
          {transactions.length === 0 ? (
            <div className="text-center py-8">
              <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">No transactions found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {transactions.map((transaction) => {
                const statusInfo = getStatusInfo(transaction.status);
                const isSender = transaction.sender_id === user.id;
                
                return (
                  <div key={transaction.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-2">
                        {statusInfo.icon}
                        <span className={`text-sm font-medium ${statusInfo.color}`}>
                          {transaction.status.charAt(0).toUpperCase() + transaction.status.slice(1)}
                        </span>
                        <span className="text-sm text-gray-500">
                          {isSender ? 'Sent' : 'Received'}
                        </span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-500">
                          {transaction.transaction_id}
                        </span>
                        <button
                          onClick={() => handleDownloadReceipt(transaction)}
                          className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-3">
                      <div>
                        <p className="text-sm text-gray-600">{isSender ? 'To' : 'From'}</p>
                        <p className="font-medium">
                          {isSender ? transaction.receiver_account_number : transaction.sender_account_number}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Amount</p>
                        <p className="font-medium">{formatCurrency(transaction.amount, transaction.currency)}</p>
                        {transaction.btc_amount && (
                          <p className="text-sm text-gray-500">
                            ({formatCurrency(transaction.btc_amount, 'BTC')})
                          </p>
                        )}
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Date</p>
                        <p className="font-medium">
                          {new Date(transaction.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    
                    {transaction.notes && (
                      <div className="mb-3">
                        <p className="text-sm text-gray-600">Notes</p>
                        <p className="text-sm">{transaction.notes}</p>
                      </div>
                    )}
                    
                    {transaction.status === 'completed' && (
                      <div className="text-sm text-green-600">
                        ✓ Transaction completed successfully
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Transaction Details Modal */}
      {showTransactionDetails && selectedTransaction && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Transaction Created</h3>
            
            <div className="space-y-3 mb-6">
              <div>
                <p className="text-sm text-gray-600">Transaction ID</p>
                <p className="font-mono text-sm">{selectedTransaction.transaction_id}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Amount</p>
                <p className="font-medium">
                  {formatCurrency(selectedTransaction.amount, selectedTransaction.currency)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Expires In</p>
                <p className="font-medium">20 minutes</p>
              </div>
            </div>
            
            <div className="flex space-x-3">
              <button
                onClick={() => {
                  handleDownloadReceipt(selectedTransaction);
                  setShowTransactionDetails(false);
                }}
                className="flex-1 bg-indigo-600 text-white py-2 px-4 rounded-md hover:bg-indigo-700 transition-colors"
              >
                Download Receipt
              </button>
              <button
                onClick={() => setShowTransactionDetails(false)}
                className="flex-1 bg-gray-300 text-gray-700 py-2 px-4 rounded-md hover:bg-gray-400 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TransferPage;