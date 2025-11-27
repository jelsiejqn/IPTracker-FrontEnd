import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import api from '../config/api';
import { removeAuthToken } from '../utils/auth';
import { isValidIP } from '../utils/validation';
import './Home.css';
import L from 'leaflet';

// Fix for default marker icons in Leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Component to update map center when location changes
function ChangeView({ center, zoom }) {
  const map = useMap();
  map.setView(center, zoom);
  return null;
}

function Home() {
  const [currentGeo, setCurrentGeo] = useState(null);
  const [ipInput, setIpInput] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [history, setHistory] = useState([]);
  const [selectedHistory, setSelectedHistory] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    fetchUserIP();
    fetchHistory();
  }, []);

  const fetchUserIP = async () => {
    try {
      setLoading(true);
      const response = await fetch('https://ipinfo.io/geo');
      const data = await response.json();
      setCurrentGeo(data);
      setError('');
    } catch (err) {
      setError('Failed to fetch your IP information');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchHistory = async () => {
    try {
      const response = await api.get('/history');
      setHistory(response.data);
    } catch (err) {
      console.error('Failed to fetch history:', err);
    }
  };

  const fetchIPInfo = async (ip) => {
    try {
      setSearching(true);
      setError('');
      const response = await fetch(`https://ipinfo.io/${ip}/geo`);
      const data = await response.json();
      
      if (data.error || data.bogon) {
        setError('Invalid IP address or unable to fetch geolocation information');
        return;
      }

      setCurrentGeo(data);
      setError('');

      // Save to history via Laravel API
      await api.post('/history', {
        ip_address: data.ip,
        city: data.city || 'Unknown',
        region: data.region || 'Unknown',
        country: data.country || 'Unknown',
        loc: data.loc || '0,0'
      });

      fetchHistory();
    } catch (err) {
      setError('Failed to fetch IP information. Please try again.');
      console.error(err);
    } finally {
      setSearching(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    
    if (!ipInput.trim()) {
      setError('Please enter an IP address');
      return;
    }

    if (!isValidIP(ipInput.trim())) {
      setError('Invalid IP address format. Please enter a valid IPv4 or IPv6 address.');
      return;
    }

    fetchIPInfo(ipInput.trim());
  };

  const handleClear = () => {
    setIpInput('');
    setError('');
    fetchUserIP();
  };

  const handleHistoryClick = (historyItem) => {
    setCurrentGeo({
      ip: historyItem.ip_address,
      city: historyItem.city,
      region: historyItem.region,
      country: historyItem.country,
      loc: historyItem.loc
    });
    setIpInput(historyItem.ip_address);
    setError('');
  };

  const handleCheckboxChange = (id) => {
    setSelectedHistory(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedHistory.length === history.length) {
      setSelectedHistory([]);
    } else {
      setSelectedHistory(history.map(item => item.id));
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedHistory.length === 0) return;

    if (!window.confirm(`Are you sure you want to delete ${selectedHistory.length} item(s)?`)) {
      return;
    }

    try {
      await api.post('/history/delete', { ids: selectedHistory });
      setSelectedHistory([]);
      fetchHistory();
    } catch (err) {
      console.error('Failed to delete history:', err);
      setError('Failed to delete selected items');
    }
  };

  const handleLogout = () => {
    removeAuthToken();
    navigate('/login');
  };

  const getCoordinates = () => {
    if (!currentGeo?.loc) return [0, 0];
    const [lat, lng] = currentGeo.loc.split(',').map(Number);
    return [lat, lng];
  };

  return (
    <div className="home-container">
      <header className="header">
        <div className="header-left">
          <div className="header-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"></circle>
              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
              <path d="M2 12h20"></path>
            </svg>
          </div>
          <div>
            <h1>IP Geolocation Tracker</h1>
            <p>Track and manage IP addresses worldwide</p>
          </div>
        </div>
        <button onClick={handleLogout} className="logout-btn">
          <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
            <polyline points="16 17 21 12 16 7"></polyline>
            <line x1="21" y1="12" x2="9" y2="12"></line>
          </svg>
          Logout
        </button>
      </header>

      <div className="content">
        <div className="left-panel">
          {/* Search Section */}
          <div className="card search-section">
            <h2>
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"></circle>
                <path d="m21 21-4.35-4.35"></path>
              </svg>
              Search IP Address
            </h2>
            <form onSubmit={handleSearch}>
              <div className="input-wrapper">
                <input
                  type="text"
                  value={ipInput}
                  onChange={(e) => setIpInput(e.target.value)}
                  placeholder="Enter IP address (e.g., 8.8.8.8)"
                  className="ip-input"
                  disabled={searching}
                />
              </div>
              <div className="button-group">
                <button type="submit" className="btn btn-primary" disabled={searching}>
                  {searching ? (
                    <>
                      <span className="spinner"></span>
                      Searching...
                    </>
                  ) : (
                    <>
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="8"></circle>
                        <path d="m21 21-4.35-4.35"></path>
                      </svg>
                      Search
                    </>
                  )}
                </button>
                <button type="button" onClick={handleClear} className="btn btn-secondary" disabled={searching}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 6h18"></path>
                    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
                    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
                  </svg>
                  Clear
                </button>
              </div>
            </form>
            {error && (
              <div className="error-alert">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="8" x2="12" y2="12"></line>
                  <line x1="12" y1="16" x2="12.01" y2="16"></line>
                </svg>
                {error}
              </div>
            )}
          </div>

          {/* Geo Info Section */}
          {loading ? (
            <div className="card loading-card">
              <div className="loading-spinner"></div>
              <p>Loading your IP information...</p>
            </div>
          ) : currentGeo && (
            <div className="card geo-info">
              <h2>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path>
                  <circle cx="12" cy="10" r="3"></circle>
                </svg>
                Geolocation Information
              </h2>
              <div className="info-grid">
                <div className="info-item">
                  <span className="label">IP Address</span>
                  <span className="value">{currentGeo.ip || 'N/A'}</span>
                </div>
                <div className="info-item">
                  <span className="label">City</span>
                  <span className="value">{currentGeo.city || 'N/A'}</span>
                </div>
                <div className="info-item">
                  <span className="label">Region</span>
                  <span className="value">{currentGeo.region || 'N/A'}</span>
                </div>
                <div className="info-item">
                  <span className="label">Country</span>
                  <span className="value">{currentGeo.country || 'N/A'}</span>
                </div>
                <div className="info-item">
                  <span className="label">Coordinates</span>
                  <span className="value">{currentGeo.loc || 'N/A'}</span>
                </div>
                {currentGeo.org && (
                  <div className="info-item">
                    <span className="label">Organization</span>
                    <span className="value">{currentGeo.org}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* History Section */}
          <div className="card history-section">
            <div className="history-header">
              <h2>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 3v5h5"></path>
                  <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8"></path>
                  <path d="M12 7v5l4 2"></path>
                </svg>
                Search History
                {history.length > 0 && (
                  <span className="history-count">{history.length}</span>
                )}
              </h2>
              {history.length > 0 && (
                <div className="history-actions">
                  <button 
                    onClick={handleSelectAll} 
                    className="btn-text"
                    title={selectedHistory.length === history.length ? 'Deselect All' : 'Select All'}
                  >
                    {selectedHistory.length === history.length ? 'Deselect All' : 'Select All'}
                  </button>
                  {selectedHistory.length > 0 && (
                    <button onClick={handleDeleteSelected} className="btn-danger">
                      <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 6h18"></path>
                        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
                        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
                      </svg>
                      Delete ({selectedHistory.length})
                    </button>
                  )}
                </div>
              )}
            </div>
            <div className="history-list">
              {history.length === 0 ? (
                <div className="no-history">
                  <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 3v5h5"></path>
                    <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8"></path>
                    <path d="M12 7v5l4 2"></path>
                  </svg>
                  <p>No search history yet</p>
                  <span>Start by searching for an IP address above</span>
                </div>
              ) : (
                history.map((item) => (
                  <div 
                    key={item.id} 
                    className={`history-item ${selectedHistory.includes(item.id) ? 'selected' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={selectedHistory.includes(item.id)}
                      onChange={() => handleCheckboxChange(item.id)}
                      className="history-checkbox"
                    />
                    <div
                      className="history-content"
                      onClick={() => handleHistoryClick(item)}
                    >
                      <div className="history-ip">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <circle cx="12" cy="12" r="10"></circle>
                          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
                          <path d="M2 12h20"></path>
                        </svg>
                        {item.ip_address}
                      </div>
                      <div className="history-location">
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"></path>
                          <circle cx="12" cy="10" r="3"></circle>
                        </svg>
                        {item.city}, {item.region}, {item.country}
                      </div>
                      <div className="history-date">
                        {new Date(item.created_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Map Section */}
        <div className="right-panel">
          <div className="card map-card">
            <h2>
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"></polygon>
                <line x1="8" y1="2" x2="8" y2="18"></line>
                <line x1="16" y1="6" x2="16" y2="22"></line>
              </svg>
              Map View
            </h2>
            {currentGeo?.loc ? (
              <div className="map-container">
                <MapContainer
                  center={getCoordinates()}
                  zoom={13}
                  style={{ height: '100%', width: '100%', borderRadius: '12px' }}
                  key={currentGeo.loc}
                >
                  <ChangeView center={getCoordinates()} zoom={13} />
                  <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  />
                  <Marker position={getCoordinates()}>
                    <Popup>
                      <div style={{ textAlign: 'center' }}>
                        <strong>{currentGeo.ip}</strong><br />
                        {currentGeo.city}, {currentGeo.region}<br />
                        {currentGeo.country}
                      </div>
                    </Popup>
                  </Marker>
                </MapContainer>
              </div>
            ) : (
              <div className="map-placeholder">
                <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"></polygon>
                  <line x1="8" y1="2" x2="8" y2="18"></line>
                  <line x1="16" y1="6" x2="16" y2="22"></line>
                </svg>
                <p>Map will appear here</p>
                <span>Search for an IP address to see its location</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Home;