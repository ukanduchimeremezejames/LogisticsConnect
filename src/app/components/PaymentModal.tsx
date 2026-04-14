import { useState, useEffect } from 'react';
import { X, DollarSign, CreditCard, CheckCircle, AlertCircle } from 'lucide-react';
import { paymentApi } from '../../utils/api';

interface PaymentModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export default function PaymentModal({ onClose, onSuccess }: PaymentModalProps) {
  const [amount, setAmount] = useState(500); // Default amount in Naira
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    // Get email from localStorage
    const user = localStorage.getItem('user');
    if (user) {
      const userData = JSON.parse(user);
      setEmail(userData.email || '');
    }
  }, []);

  const handlePayment = async () => {
    if (!email || !amount) {
      setError('Please enter all required fields');
      return;
    }

    if (amount < 100) {
      setError('Minimum payment amount is ₦100');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const { authorizationUrl, reference } = await paymentApi.initialize(email, amount);

      // Open Paystack payment page in new window
      const paymentWindow = window.open(
        authorizationUrl,
        'paystack_payment',
        'width=500,height=700'
      );

      // Poll for payment completion
      const pollInterval = setInterval(async () => {
        if (paymentWindow?.closed) {
          clearInterval(pollInterval);
          setLoading(false);
          setVerifying(true);

          try {
            await paymentApi.verify(reference);
            setVerifying(false);
            onSuccess();
          } catch (err: any) {
            setVerifying(false);
            setError(err.message || 'Payment verification failed');
            console.error('Payment verification error:', err);
          }
        }
      }, 1000);
    } catch (err: any) {
      setError(err.message || 'Payment initialization failed');
      console.error('Payment error:', err);
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <DollarSign className="w-6 h-6 text-blue-600" />
            Activate Visibility
          </h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition"
            disabled={loading || verifying}
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {verifying ? (
            <div className="text-center py-8">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
                <div className="animate-spin rounded-full h-10 w-10 border-4 border-blue-600 border-t-transparent"></div>
              </div>
              <h4 className="text-lg font-semibold text-gray-900 mb-2">Verifying Payment...</h4>
              <p className="text-gray-600">Please wait while we confirm your payment</p>
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-4 bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-red-700">{error}</p>
                </div>
              )}

              <div className="bg-gradient-to-br from-blue-50 to-green-50 rounded-lg p-6 mb-6">
                <h4 className="font-semibold text-gray-900 mb-3">What you get:</h4>
                <ul className="space-y-2 text-sm text-gray-700">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    24-hour profile visibility
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    Appear in user searches
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    Direct WhatsApp connections
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    Instant activation
                  </li>
                </ul>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="your@email.com"
                    disabled={loading}
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Amount (₦)
                  </label>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 transform -translate-y-1/2 text-gray-500">
                      ₦
                    </span>
                    <input
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(Number(e.target.value))}
                      className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      min="100"
                      step="50"
                      disabled={loading}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Minimum: ₦100</p>
                </div>

                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-gray-700">Duration:</span>
                    <span className="font-semibold text-gray-900">24 Hours</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-700">Total Amount:</span>
                    <span className="font-bold text-2xl text-blue-600">₦{amount.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <button
                onClick={handlePayment}
                disabled={loading}
                className="w-full mt-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-4 rounded-lg transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <CreditCard className="w-5 h-5" />
                    <span>Pay with Paystack</span>
                  </>
                )}
              </button>

              <p className="text-xs text-gray-500 text-center mt-4">
                Secure payment powered by Paystack
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
