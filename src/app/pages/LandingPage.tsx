import { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { Search, MapPin, Package, Truck, Users, CheckCircle } from 'lucide-react';
import { agentApi } from '../../utils/api';
import Navbar from '../components/Navbar';
import AgentCard from '../components/AgentCard';
import FilterSidebar from '../components/FilterSidebar';

export default function LandingPage() {
  const [agents, setAgents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    city: '',
    state: '',
    service: '',
    searchQuery: '',
  });

  useEffect(() => {
    fetchAgents();
  }, []);

  const fetchAgents = async (appliedFilters?: any) => {
    try {
      setLoading(true);
      const filterParams = appliedFilters || filters;
      const { agents: fetchedAgents } = await agentApi.getActiveAgents({
        city: filterParams.city || undefined,
        state: filterParams.state || undefined,
        service: filterParams.service || undefined,
      });
      setAgents(fetchedAgents);
    } catch (error) {
      console.error('Error fetching agents:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    fetchAgents(filters);
  };

  const handleFilterChange = (newFilters: any) => {
    setFilters({ ...filters, ...newFilters });
    fetchAgents({ ...filters, ...newFilters });
  };

  const filteredAgents = agents.filter((agent) => {
    if (!filters.searchQuery) return true;
    const query = filters.searchQuery.toLowerCase();
    return (
      agent.business_name?.toLowerCase().includes(query) ||
      agent.location_city?.toLowerCase().includes(query) ||
      agent.location_state?.toLowerCase().includes(query) ||
      agent.services?.some((s: string) => s.toLowerCase().includes(query))
    );
  });

  return (
    <div className="min-h-screen">
      <Navbar />

      {/* Hero Section */}
      <div className="bg-gradient-to-r from-blue-600 to-green-600 text-white py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h1 className="text-5xl font-bold mb-6">
              Find Verified Logistics Agents Near You
            </h1>
            <p className="text-xl mb-8 text-blue-100">
              Connect with professional logistics agents for all your delivery, moving, and freight needs
            </p>

            {/* Search Bar */}
            <div className="max-w-3xl mx-auto bg-white rounded-lg shadow-xl p-4">
              <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1 relative">
                  <MapPin className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                  <input
                    type="text"
                    placeholder="Enter city or state..."
                    className="w-full pl-10 pr-4 py-3 rounded-lg border border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
                    value={filters.searchQuery}
                    onChange={(e) => setFilters({ ...filters, searchQuery: e.target.value })}
                  />
                </div>
                <button
                  onClick={handleSearch}
                  className="bg-blue-600 text-white px-8 py-3 rounded-lg hover:bg-blue-700 transition font-semibold flex items-center justify-center gap-2"
                >
                  <Search className="w-5 h-5" />
                  Find Agents
                </button>
              </div>
            </div>

            {/* Stats */}
            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="text-center">
                <div className="text-4xl font-bold mb-2">{agents.length}+</div>
                <div className="text-blue-100">Active Agents</div>
              </div>
              <div className="text-center">
                <div className="text-4xl font-bold mb-2">24/7</div>
                <div className="text-blue-100">Available</div>
              </div>
              <div className="text-center">
                <div className="text-4xl font-bold mb-2">100%</div>
                <div className="text-blue-100">Verified</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold text-center mb-12 text-gray-900">
            Why Choose Our Platform?
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="text-center p-6">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
                <CheckCircle className="w-8 h-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2 text-gray-900">Verified Agents</h3>
              <p className="text-gray-600">All agents are verified and actively available</p>
            </div>
            <div className="text-center p-6">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 rounded-full mb-4">
                <MapPin className="w-8 h-8 text-green-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2 text-gray-900">Location-Based</h3>
              <p className="text-gray-600">Find agents in your specific area</p>
            </div>
            <div className="text-center p-6">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-purple-100 rounded-full mb-4">
                <Truck className="w-8 h-8 text-purple-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2 text-gray-900">Multiple Services</h3>
              <p className="text-gray-600">Delivery, moving, freight, and more</p>
            </div>
          </div>
        </div>
      </div>

      {/* Agents Section */}
      <div className="py-16 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row gap-8">
            {/* Filters Sidebar */}
            <div className="lg:w-64 flex-shrink-0">
              <FilterSidebar
                filters={filters}
                onFilterChange={handleFilterChange}
              />
            </div>

            {/* Agent Grid */}
            <div className="flex-1">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-gray-900">
                  Available Agents ({filteredAgents.length})
                </h2>
                <p className="text-gray-600">Active agents in your area</p>
              </div>

              {loading ? (
                <div className="text-center py-12">
                  <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent"></div>
                  <p className="mt-4 text-gray-600">Loading agents...</p>
                </div>
              ) : filteredAgents.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-lg shadow">
                  <Package className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-900 mb-2">
                    No agents found
                  </h3>
                  <p className="text-gray-600">
                    Try adjusting your filters or search in a different location
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredAgents.map((agent) => (
                    <AgentCard key={agent.id} agent={agent} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="bg-gradient-to-r from-blue-600 to-green-600 text-white py-16">
        <div className="max-w-4xl mx-auto text-center px-4 sm:px-6 lg:px-8">
          <h2 className="text-3xl font-bold mb-4">Are you a logistics agent?</h2>
          <p className="text-xl mb-8 text-blue-100">
            Join our platform and connect with customers in your area
          </p>
          <Link
            to="/signup"
            className="inline-flex items-center gap-2 bg-white text-blue-600 px-8 py-4 rounded-lg hover:bg-gray-100 transition font-semibold text-lg"
          >
            <Users className="w-6 h-6" />
            Join as Agent
          </Link>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p>&copy; 2026 Logistics Connect. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
