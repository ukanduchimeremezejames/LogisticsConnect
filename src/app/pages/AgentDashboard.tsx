import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import {
  User,
  MapPin,
  Phone,
  Briefcase,
  Clock,
  DollarSign,
  CheckCircle,
  AlertCircle,
  Edit,
  Save,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import PaymentModal from '../components/PaymentModal';
import { agentApi, paymentApi } from '../../utils/api';

const SERVICES = [
  'Delivery',
  'Moving',
  'Freight',
  'Courier',
  'Warehousing',
  'Interstate Transport',
  'Local Dispatch',
  'Express Delivery',
];

const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT', 'Gombe',
  'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara',
  'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau',
  'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'
];

export default function AgentDashboard() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [agent, setAgent] = useState<any>(null);
  const [activePayment, setActivePayment] = useState<any>(null);
  const [paymentHistory, setPaymentHistory] = useState<any[]>([]);
  const [timeRemaining, setTimeRemaining] = useState('');
  const [profileData, setProfileData] = useState({
    business_name: '',
    description: '',
    whatsapp_number: '',
    location_city: '',
    location_state: '',
    services: [] as string[],
  });

  useEffect(() => {
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) {
      navigate('/login');
      return;
    }

    fetchAgentProfile();
    fetchPaymentStatus();
  }, []);

  useEffect(() => {
    if (!activePayment?.expires_at) return;

    const updateTimer = () => {
      const now = new Date().getTime();
      const expiry = new Date(activePayment.expires_at).getTime();
      const diff = expiry - now;

      if (diff <= 0) {
        setTimeRemaining('Expired');
        setActivePayment(null);
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      setTimeRemaining(`${hours}h ${minutes}m`);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 60000);

    return () => clearInterval(interval);
  }, [activePayment]);

  const fetchAgentProfile = async () => {
    try {
      const { agent: fetchedAgent } = await agentApi.getMyProfile();
      if (fetchedAgent) {
        setAgent(fetchedAgent);
        setProfileData({
          business_name: fetchedAgent.business_name || '',
          description: fetchedAgent.description || '',
          whatsapp_number: fetchedAgent.whatsapp_number || '',
          location_city: fetchedAgent.location_city || '',
          location_state: fetchedAgent.location_state || '',
          services: fetchedAgent.services || [],
        });
        if (fetchedAgent.activePayment) {
          setActivePayment(fetchedAgent.activePayment);
        }
      } else {
        setEditing(true);
      }
    } catch (error) {
      console.error('Error fetching agent profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPaymentStatus = async () => {
    try {
      const { activePayment: active, paymentHistory: history } = await paymentApi.getStatus();
      setActivePayment(active);
      setPaymentHistory(history);
    } catch (error) {
      console.error('Error fetching payment status:', error);
    }
  };

  const handleSaveProfile = async () => {
    try {
      setSaving(true);
      const { agent: updatedAgent } = await agentApi.saveProfile(profileData);
      setAgent(updatedAgent);
      setEditing(false);
    } catch (error: any) {
      alert(`Error saving profile: ${error.message}`);
      console.error('Error saving profile:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleServiceToggle = (service: string) => {
    setProfileData({
      ...profileData,
      services: profileData.services.includes(service)
        ? profileData.services.filter((s) => s !== service)
        : [...profileData.services, service],
    });
  };

  const handlePaymentSuccess = () => {
    setShowPaymentModal(false);
    fetchPaymentStatus();
  };

  if (loading) {
    return (
      <div className="min-h-screen">
        <Navbar />
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent"></div>
        </div>
      </div>
    );
  }

  const isActive = !!activePayment;

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Agent Dashboard</h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Profile Section */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <User className="w-6 h-6" />
                  Agent Profile
                </h2>
                {!editing && (
                  <button
                    onClick={() => setEditing(true)}
                    className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium"
                  >
                    <Edit className="w-4 h-4" />
                    Edit
                  </button>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Business Name
                  </label>
                  {editing ? (
                    <input
                      type="text"
                      value={profileData.business_name}
                      onChange={(e) =>
                        setProfileData({ ...profileData, business_name: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Your business name"
                    />
                  ) : (
                    <p className="text-gray-900">{agent?.business_name || 'Not set'}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Description
                  </label>
                  {editing ? (
                    <textarea
                      value={profileData.description}
                      onChange={(e) =>
                        setProfileData({ ...profileData, description: e.target.value })
                      }
                      rows={3}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Tell customers about your services..."
                    />
                  ) : (
                    <p className="text-gray-900">{agent?.description || 'Not set'}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                    <Phone className="w-4 h-4" />
                    WhatsApp Number
                  </label>
                  {editing ? (
                    <input
                      type="tel"
                      value={profileData.whatsapp_number}
                      onChange={(e) =>
                        setProfileData({ ...profileData, whatsapp_number: e.target.value })
                      }
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="+234..."
                    />
                  ) : (
                    <p className="text-gray-900">{agent?.whatsapp_number || 'Not set'}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                      <MapPin className="w-4 h-4" />
                      State
                    </label>
                    {editing ? (
                      <select
                        value={profileData.location_state}
                        onChange={(e) =>
                          setProfileData({ ...profileData, location_state: e.target.value })
                        }
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value="">Select state</option>
                        {NIGERIAN_STATES.map((state) => (
                          <option key={state} value={state}>
                            {state}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <p className="text-gray-900">{agent?.location_state || 'Not set'}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      City
                    </label>
                    {editing ? (
                      <input
                        type="text"
                        value={profileData.location_city}
                        onChange={(e) =>
                          setProfileData({ ...profileData, location_city: e.target.value })
                        }
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Lagos"
                      />
                    ) : (
                      <p className="text-gray-900">{agent?.location_city || 'Not set'}</p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2 flex items-center gap-2">
                    <Briefcase className="w-4 h-4" />
                    Services Offered
                  </label>
                  {editing ? (
                    <div className="grid grid-cols-2 gap-2">
                      {SERVICES.map((service) => (
                        <label
                          key={service}
                          className="flex items-center gap-2 p-2 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50"
                        >
                          <input
                            type="checkbox"
                            checked={profileData.services.includes(service)}
                            onChange={() => handleServiceToggle(service)}
                            className="w-4 h-4 text-blue-600 focus:ring-2 focus:ring-blue-500"
                          />
                          <span className="text-sm text-gray-900">{service}</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {agent?.services?.length > 0 ? (
                        agent.services.map((service: string) => (
                          <span
                            key={service}
                            className="bg-blue-100 text-blue-700 px-3 py-1 rounded-full text-sm font-medium"
                          >
                            {service}
                          </span>
                        ))
                      ) : (
                        <p className="text-gray-500">No services selected</p>
                      )}
                    </div>
                  )}
                </div>

                {editing && (
                  <div className="flex gap-4 pt-4">
                    <button
                      onClick={handleSaveProfile}
                      disabled={saving}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg transition flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {saving ? (
                        <>
                          <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="w-5 h-5" />
                          Save Profile
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => {
                        setEditing(false);
                        if (agent) {
                          setProfileData({
                            business_name: agent.business_name || '',
                            description: agent.description || '',
                            whatsapp_number: agent.whatsapp_number || '',
                            location_city: agent.location_city || '',
                            location_state: agent.location_state || '',
                            services: agent.services || [],
                          });
                        }
                      }}
                      className="px-6 py-3 border border-gray-300 text-gray-700 font-semibold rounded-lg hover:bg-gray-50"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Payment History */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                <Clock className="w-6 h-6" />
                Payment History
              </h2>

              {paymentHistory.length === 0 ? (
                <p className="text-gray-500 text-center py-8">No payment history yet</p>
              ) : (
                <div className="space-y-3">
                  {paymentHistory.map((payment) => (
                    <div
                      key={payment.id}
                      className="flex items-center justify-between p-4 border border-gray-200 rounded-lg"
                    >
                      <div>
                        <p className="font-semibold text-gray-900">
                          ₦{payment.amount.toLocaleString()}
                        </p>
                        <p className="text-sm text-gray-500">
                          {new Date(payment.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div
                        className={`px-3 py-1 rounded-full text-sm font-medium ${
                          payment.status === 'completed'
                            ? 'bg-green-100 text-green-700'
                            : payment.status === 'pending'
                            ? 'bg-yellow-100 text-yellow-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {payment.status}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Status Card */}
            <div className="bg-white rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Visibility Status</h3>

              {isActive ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-green-600">
                    <CheckCircle className="w-6 h-6" />
                    <span className="font-semibold">Active</span>
                  </div>
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <p className="text-sm text-green-700 mb-2">Your profile is visible to users</p>
                    <div className="flex items-center gap-2 text-green-800">
                      <Clock className="w-4 h-4" />
                      <span className="font-semibold">Expires in: {timeRemaining}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-red-600">
                    <AlertCircle className="w-6 h-6" />
                    <span className="font-semibold">Inactive</span>
                  </div>
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <p className="text-sm text-red-700">
                      Your profile is not visible to users. Activate visibility to start receiving
                      customers.
                    </p>
                  </div>
                </div>
              )}

              <button
                onClick={() => setShowPaymentModal(true)}
                disabled={!agent}
                className="w-full mt-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <DollarSign className="w-5 h-5" />
                {isActive ? 'Extend Visibility' : 'Activate Visibility'}
              </button>

              {!agent && (
                <p className="text-sm text-gray-500 mt-2 text-center">
                  Complete your profile first
                </p>
              )}
            </div>

            {/* Info Card */}
            <div className="bg-gradient-to-br from-blue-50 to-green-50 rounded-xl shadow-lg p-6">
              <h3 className="text-lg font-bold text-gray-900 mb-3">How it works</h3>
              <ul className="space-y-3 text-sm text-gray-700">
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span>Complete your profile with services and location</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span>Activate 24-hour visibility with payment</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span>Users find you and contact via WhatsApp</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <span>Renew anytime to stay visible</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Modal */}
      {showPaymentModal && (
        <PaymentModal onClose={() => setShowPaymentModal(false)} onSuccess={handlePaymentSuccess} />
      )}
    </div>
  );
}
