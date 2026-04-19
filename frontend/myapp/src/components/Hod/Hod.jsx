'use client';
import { useNavigate } from 'react-router-dom';
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import '../Hod/Hod.css';
import { QRCodeCanvas } from 'qrcode.react';

const API_BASE_URL = 'http://127.0.0.1:8000';

// Popup Notification Component
const NotificationPopup = ({ message, onClose }) => {
  if (!message.text) return null;

  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 5000);
    return () => clearTimeout(timer);
  }, [message.text, onClose]);

  const getIcon = () => {
    switch (message.type) {
      case 'success': return '✅';
      case 'error': return '❌';
      case 'Notification': return '🔔';
      case 'info': return 'ℹ️';
      default: return '💡';
    }
  };

  return (
    <div className={`notification-popup ${message.type}`}>
      <div className="notification-content">
        <div className="notification-icon">
          {getIcon()}
        </div>
        <div className="notification-text">
          <strong>{message.type === 'success' ? 'Success' : 
                   message.type === 'error' ? 'Error' : 
                   message.type === 'Notification' ? 'Notification' : 'Info'}</strong>
          <p>{message.text}</p>
        </div>
        <button 
          className="notification-close" 
          onClick={onClose}
          aria-label="Close notification"
        >
          ×
        </button>
      </div>
      <div className="notification-progress"></div>
    </div>
  );
};

const Dashboard = () => {
  const [pendingApprovals, setPendingApprovals] = useState([]);
  const [myRequests, setMyRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [activeRequestTab, setActiveRequestTab] = useState('all');
  const [user, setUser] = useState({
    name: "",
    role: "",
    email: "",
    empid: ""
  });
  
  // QR and Code modal states
  const [showQRModal, setShowQRModal] = useState(false);
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [generatedCode, setGeneratedCode] = useState('');

  const navigate = useNavigate();
  
  const showMessage = (type, text) => {
    setMessage({ type, text });
  };

  const closeMessage = () => {
    setMessage({ type: '', text: '' });
  };

  useEffect(() => {
    const storedUser = localStorage.getItem("currentUser");
  
    if (storedUser) {
      const parsedUser = JSON.parse(storedUser);
  
      setUser({
        name: parsedUser.name,
        role: parsedUser.role,
        empid: parsedUser.empid,
        email: parsedUser.email,
      });
      
      showMessage('info', `Welcome back, ${parsedUser.name}!`);
    } else {
      navigate("/");
    }
  }, [navigate]);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [stats, setStats] = useState({
    monthlyConsumption: 1,
    totalActivePasses: 9,
    totalPasses: 2026,
    recentMonths: [
      { month: 'OCT', passes: 45 },
      { month: 'NOV', passes: 67 },
      { month: 'DEC', passes: 89 },
      { month: 'JAN', passes: 120 },
      { month: 'FEB', passes: 156 }
    ]
  });
  const [notifications, setNotifications] = useState([
    { id: 1, message: 'New pass request from Student Affairs', time: '10 min ago', read: false },
    { id: 2, message: 'Visitor QR Code expiring in 2 hours', time: '1 hour ago', read: false },
    { id: 3, message: 'Monthly report is ready', time: '2 hours ago', read: true }
  ]);
  const [activeTab, setActiveTab] = useState('dashboard');

  // Generate a random 4-digit code
  const generateFourDigitCode = () => {
    return Math.floor(1000 + Math.random() * 9000).toString();
  };

  // Handle QR code button click
  const handleShowQR = (request) => {
    setSelectedRequest(request);
    setShowQRModal(true);
  };

  // Handle Code button click
  const handleShowCode = (request) => {
    setSelectedRequest(request);
    const code = generateFourDigitCode();
    setGeneratedCode(code);
    setShowCodeModal(true);
  };

  // Close modals
  const closeModals = () => {
    setShowQRModal(false);
    setShowCodeModal(false);
    setSelectedRequest(null);
    setGeneratedCode('');
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setStats(prev => ({
        ...prev,
        totalActivePasses: Math.floor(Math.random() * 5) + 7
      }));
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sidebarOpen && !e.target.closest('.sidebar') && !e.target.closest('.hamburger-btn')) {
        setSidebarOpen(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [sidebarOpen]);

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        setSidebarOpen(false);
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, []);

  const handleLogout = () => {
    showMessage('info', 'Logging out...');
    setTimeout(() => {
      navigate('/');
      setActiveTab('Login');
      setSidebarOpen(false);
    }, 1000);
  };

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const handleNavClick = (tab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  const handleToRequestForm = () => {
    navigate('/request-four');
    setActiveTab('request-four');
    setSidebarOpen(false);
  };

  const markNotificationAsRead = (id) => {
    setNotifications(notifications.map(notif => 
      notif.id === id ? { ...notif, read: true } : notif
    ));
    showMessage('success', 'Notification marked as read');
  };

  const clearAllNotifications = () => {
    setNotifications([]);
    showMessage('success', 'All notifications cleared');
  };

  const handleCreatePass = () => {
    navigate('/request-form');
    setActiveTab('request-form');
  };

  const handleViewAnalytics = () => {
    showMessage('info', 'Opening Analytics Dashboard...');
  };

  const handleMonthClick = (month) => {
    showMessage('info', `Viewing details for ${month}`);
  };

  const fetchPendingApprovals = async () => {
    if (!user.empid) return;
    
    try {
      const response = await axios.get(`${API_BASE_URL}/get-pending-approvals/`, {
        params: { empid: user.empid }
      });
      
      if (response.data.success) {
        const newPendingApprovals = response.data.data || [];
        setPendingApprovals(newPendingApprovals);
        
        if (newPendingApprovals.length > 0 && newPendingApprovals.length > pendingApprovals.length) {
          showMessage('Notification', `You have ${newPendingApprovals.length} new pending approvals!`);
        }
      }
    } catch (error) {
      console.error('Error fetching pending approvals:', error);
      showMessage('error', 'Failed to load pending approvals');
    }
  };

  const fetchMyRequests = async () => {
    if (!user.empid) return;
    
    setLoadingRequests(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/get-my-requests/`, {
        params: { empid: user.empid }
      });
      
      if (response.data.success) {
        // Ensure all IDs are strings for safe slicing
        const formattedRequests = (response.data.data || []).map(request => ({
          ...request,
          id: String(request.id || ''), // Convert ID to string
          employee_id: String(request.employee_id || ''),
          out_time: request.out_time || '',
          in_time: request.in_time || '',
          date: request.date || new Date().toISOString().split('T')[0],
          department: request.department || '',
          purpose: request.purpose || '',
          status: request.status || 'pending_principal',
          employee_name: request.employee_name || 'Visitor'
        }));
        setMyRequests(formattedRequests);
      }
    } catch (error) {
      console.error('Error fetching my requests:', error);
      showMessage('error', 'Failed to load your requests');
    } finally {
      setLoadingRequests(false);
    }
  };

  useEffect(() => {
    if (user.empid) {
      fetchPendingApprovals();
      fetchMyRequests();
    }
  }, [user.empid, refreshKey]);

  const refreshData = () => {
    setRefreshKey(prev => prev + 1);
    showMessage('info', 'Refreshing data...');
  };

  const handleReviewRequest = (request) => {
    showMessage('info', `Reviewing request from ${request.employee_name}`);
    navigate('/notifications');
  };

  const handleViewRequestDetails = (request) => {
    showMessage('info', `Viewing details for ${request.employee_name}`);
    navigate('/hod/request-details', { state: { request } });
  };

  // Get filtered requests based on active tab
  const getFilteredRequests = () => {
    switch(activeRequestTab) {
      case 'pending':
        return myRequests.filter(r => r.status === "pending_principal");
      case 'approved':
        return myRequests.filter(r => r.status === "approved");
      case 'rejected':
        return myRequests.filter(r => r.status === "rejected");
      default:
        return myRequests;
    }
  };

  const filteredRequests = getFilteredRequests();

  // Helper function to safely get request ID
  const getRequestId = (request) => {
    if (!request) return 'N/A';
    
    // Try different ID properties
    const id = request.id || request.request_id || request.employee_id || '';
    
    if (typeof id === 'string' && id.length > 0) {
      return id.slice(-8); // Get last 8 characters
    }
    
    if (typeof id === 'number') {
      return String(id).slice(-8); // Convert number to string and get last 8
    }
    
    return 'N/A';
  };

  // Helper function to safely format time
  const formatTime = (timeString) => {
    if (!timeString) return '--:--';
    if (typeof timeString === 'string') {
      return timeString.split(':').slice(0, 2).join(':');
    }
    return '--:--';
  };

  // Helper function to safely format date
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric'
      });
    } catch (error) {
      return 'Invalid Date';
    }
  };

  return (
    <div className="dashboard-container">
      <NotificationPopup message={message} onClose={closeMessage} />
      
      <div 
        className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <button 
        className={`hamburger-btn ${sidebarOpen ? 'active' : ''}`}
        onClick={toggleSidebar}
        aria-label="Toggle menu"
      >
        <span className="hamburger-line"></span>
        <span className="hamburger-line"></span>
        <span className="hamburger-line"></span>
      </button>

      <div className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="app-logo">
            <div className="logo-circle">GP</div>
            <h2>Gate Pass App</h2>
          </div>
          <p className="college-name">SVR Engineering College</p>
        </div>

        <div className="user-info">
          <div className="user-avatar">
            <span>👤</span>
          </div>
          <div className="user-details">
            <h3>{user.name}</h3>
            <p className="user-role">{user.role}</p>
          </div>
        </div>

        <nav className="sidebar-nav">
          <button 
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => handleNavClick('dashboard')}
          >
            <span className="nav-icon">📊</span>
            Dashboard
          </button>
          <button 
            className={`nav-item ${activeTab === 'requests' ? 'active' : ''}`}
             onClick={handleToRequestForm}
          >
            <span className="nav-icon">📝</span>
            Gate Pass Form
          </button>
          <button 
            className={`nav-item ${activeTab === 'reports' ? 'active' : ''}`}
            onClick={() => handleNavClick('reports')}
          >
            <span className="nav-icon">📈</span>
            Reports
          </button>
          <button 
            className={`nav-item ${activeTab === 'notifications' ? 'active' : ''}`}
            onClick={() => {
              handleNavClick('notifications');
              navigate('/notifications');
            }}
          >
            <span className="nav-icon">🔔</span>
            Notifications
            {pendingApprovals.length > 0 && (
              <span className="notification-badge">
                {pendingApprovals.length}
              </span>
            )}
          </button>
          <button 
            className={`nav-item ${activeTab === 'change-password' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('otp3');
              navigate('/otp3', {
                state: {
                  empid: user.empid,
                  email: user.email,
                  fromDashboard: true,
                },
              });
              setSidebarOpen(false);
            }}
          > 
            <span className="nav-icon">🔑</span>
            Change Password
          </button>
        </nav>

        <button className="logout-btn" onClick={handleLogout}>
          <span className="logout-icon">🚪</span>
          Logout
        </button>
      </div>

      <div className="main-content">
        <header className="dashboard-header">
          <div className="header-left">
            <h1>Hi, {user.name} 👋</h1>
            <p className="welcome-text">Welcome to OutPass APP</p>
          </div>
          <div className="header-right">
            <button className="create-pass-btn" onClick={handleCreatePass}>
              <span>+</span> Gate Pass Form
            </button>
            <button className="logout-btn-header" onClick={handleLogout}>
              <span className="logout-icon">🚪</span>
              Logout
            </button>
            <div className="date-time">
              <span className="date">{new Date().toLocaleDateString('en-US', { 
                weekday: 'long', 
                year: 'numeric', 
                month: 'long', 
                day: 'numeric' 
              })}</span>
              <span className="time">{new Date().toLocaleTimeString('en-US', { 
                hour: '2-digit', 
                minute: '2-digit' 
              })}</span>
            </div>
          </div>
        </header>

        <div className="dashboard-content">
          <div className="welcome-card">
            <div className="welcome-content">
              <h2>Streamline Your Visitor Management</h2>
              <p>Streamline your visitor management with our new digital pass system. Create QR codes instantly and track entry logs in real-time.</p>
              <div className="features-list">
                <span className="feature">✓ Instant QR Code Generation</span>
                <span className="feature">✓ Real-time Tracking</span>
                <span className="feature">✓ Digital Records</span>
                <span className="feature">✓ Analytics Dashboard</span>
              </div>
            </div>
            <div className="welcome-illustration">
              <div className="illustration">📱🔐</div>
            </div>
          </div>

          <div className="dashboard-grid">
            <div className="card consumption-card">
              <div className="card-header">
                <h3>Monthly Pass Consumption</h3>
                <span className="card-badge">Current Month</span>
              </div>
              <div className="consumption-content">
                <div className="consumption-number">
                  <span className="current">{stats.monthlyConsumption}</span>
                  <span className="total">/10</span>
                </div>
                <div className="consumption-details">
                  <p className="active-passes">Active passes: {stats.totalActivePasses}</p>
                  <p className="consumption-info">Limit: 10 passes per month</p>
                </div>
                <div className="progress-bar">
                  <div 
                    className="progress-fill"
                    style={{ width: `${(stats.monthlyConsumption / 10) * 100}%` }}
                  ></div>
                </div>
                <button className="view-analytics-btn" onClick={handleViewAnalytics}>
                  View Analytics →
                </button>
              </div>
            </div>

            <div className="card annual-card">
              <div className="card-header">
                <h3>ANNUAL OVERVIEW</h3>
                <span className="card-badge">2026</span>
              </div>
              <div className="annual-content">
                <div className="total-passes">
                  <h4>Total Passes</h4>
                  <div className="total-number">{stats.totalPasses}</div>
                </div>
                <div className="monthly-breakdown">
                  {stats.recentMonths.map((monthData, index) => (
                    <div 
                      key={index}
                      className="month-item"
                      onClick={() => handleMonthClick(monthData.month)}
                    >
                      <span className="month-name">{monthData.month}</span>
                      <div className="month-bar-container">
                        <div 
                          className="month-bar"
                          style={{ 
                            height: `${(monthData.passes / 200) * 100}%`,
                            backgroundColor: `hsl(${index * 60}, 70%, 50%)`
                          }}
                        ></div>
                      </div>
                      <span className="month-count">{monthData.passes}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="card quick-actions-card">
              <div className="card-header">
                <h3>Quick Actions</h3>
              </div>
              <div className="quick-actions">
                <button className="action-btn" onClick={() => showMessage('info', 'Generating QR Code...')}>
                  <span className="action-icon">📋</span>
                  Generate QR
                </button>
                <button className="action-btn" onClick={() => showMessage('info', 'Adding new visitor...')}>
                  <span className="action-icon">👥</span>
                  Add Visitor
                </button>
                <button className="action-btn" onClick={() => showMessage('info', 'Exporting data...')}>
                  <span className="action-icon">📤</span>
                  Export Data
                </button>
                <button className="action-btn" onClick={() => showMessage('info', 'Sending alerts...')}>
                  <span className="action-icon">📧</span>
                  Send Alerts
                </button>
              </div>
            </div>

            <div className="card notifications-card">
              <div className="card-header">
                <h3>Recent Notifications</h3>
                {notifications.length > 0 && (
                  <button 
                    className="clear-all-btn"
                    onClick={clearAllNotifications}
                  >
                    Clear All
                  </button>
                )}
              </div>
              <div className="notifications-list">
                {notifications.length > 0 ? (
                  notifications.map(notification => (
                    <div 
                      key={notification.id}
                      className={`notification-item ${notification.read ? 'read' : 'unread'}`}
                      onClick={() => markNotificationAsRead(notification.id)}
                    >
                      <div className="notification-content">
                        <p className="notification-message">{notification.message}</p>
                        <span className="notification-time">{notification.time}</span>
                      </div>
                      {!notification.read && <div className="unread-dot"></div>}
                    </div>
                  ))
                ) : (
                  <div className="no-notifications">
                    <p>No new notifications</p>
                  </div>
                )}
              </div>
            </div>
          </div>
          
          {/* My Gate Pass Requests - Premium UI */}
          <div className="card refined-requests-panel">
            <div className="card-header elegant-header">
              <div className="header-content-wrapper">
                <div className="title-section-elegant">
                  <div className="title-icon-container">
                    <div className="icon-wrapper-elegant">
                      <svg className="title-icon" viewBox="0 0 24 24" fill="none">
                        <path d="M9 12L11 14L15 10M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" 
                          stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                      </svg>
                    </div>
                  </div>
                  <div className="title-content-elegant">
                    <h2 className="card-title-elegant">Gate Pass Requests</h2>
                    <p className="card-subtitle-elegant">Track and manage all submitted requests</p>
                  </div>
                </div>
                
                <div className="stats-section-elegant">
                  <div className="stats-grid">
                    <div className="stat-item-elegant">
                      <div className="stat-icon-wrapper total-stat">
                        <svg viewBox="0 0 24 24" fill="none" width="20" height="20">
                          <path d="M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" 
                            stroke="currentColor" strokeWidth="1.5"/>
                          <path d="M12 7V12L15 15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                        </svg>
                      </div>
                      <div className="stat-content-elegant">
                        <div className="stat-number-elegant">{myRequests.length}</div>
                        <div className="stat-label-elegant">Total Requests</div>
                      </div>
                    </div>
                    
                    <div className="stat-item-elegant">
                      <div className="stat-icon-wrapper pending-stat">
                        <svg viewBox="0 0 24 24" fill="none" width="20" height="20">
                          <path d="M12 2V6M12 18V22M4 12H8M16 12H20M19.071 19.071L16.25 16.25M19.071 5L16.25 7.821M4.929 19.071L7.75 16.25M4.929 5L7.75 7.821" 
                            stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </div>
                      <div className="stat-content-elegant">
                        <div className="stat-number-elegant pending-count">
                          {myRequests.filter(r => r.status === "pending_principal").length}
                        </div>
                        <div className="stat-label-elegant">Pending Review</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="filter-section-elegant">
              <div className="filter-tabs-elegant">
                <button 
                  className={`filter-tab-elegant ${activeRequestTab === 'all' ? 'active' : ''}`}
                  onClick={() => setActiveRequestTab('all')}
                >
                  <span className="tab-label">All</span>
                  <span className="tab-badge-elegant">{myRequests.length}</span>
                </button>
                <button 
                  className={`filter-tab-elegant ${activeRequestTab === 'pending' ? 'active' : ''}`}
                  onClick={() => setActiveRequestTab('pending')}
                >
                  <span className="tab-label">Pending</span>
                  <span className="tab-badge-elegant pending-badge">
                    {myRequests.filter(r => r.status === "pending_principal").length}
                  </span>
                </button>
                <button 
                  className={`filter-tab-elegant ${activeRequestTab === 'approved' ? 'active' : ''}`}
                  onClick={() => setActiveRequestTab('approved')}
                >
                  <span className="tab-label">Approved</span>
                  <span className="tab-badge-elegant approved-badge">
                    {myRequests.filter(r => r.status === "approved").length}
                  </span>
                </button>
                <button 
                  className={`filter-tab-elegant ${activeRequestTab === 'rejected' ? 'active' : ''}`}
                  onClick={() => setActiveRequestTab('rejected')}
                >
                  <span className="tab-label">Rejected</span>
                  <span className="tab-badge-elegant rejected-badge">
                    {myRequests.filter(r => r.status === "rejected").length}
                  </span>
                </button>
              </div>
            </div>

            <div className="requests-container-elegant">
              {loadingRequests ? (
                <div className="loading-state-elegant">
                  <div className="loading-spinner-elegant">
                    <div className="spinner-ring"></div>
                  </div>
                  <div className="loading-content">
                    <h4 className="loading-title">Loading requests</h4>
                    <p className="loading-subtitle">Fetching your gate pass requests...</p>
                  </div>
                </div>
              ) : filteredRequests.length === 0 ? (
                <div className="empty-state-elegant">
                  <div className="empty-illustration-elegant">
                    <svg className="empty-svg-elegant" viewBox="0 0 200 150" fill="none">
                      <path d="M150 60H50C42.268 60 36 66.268 36 74V126C36 133.732 42.268 140 50 140H150C157.732 140 164 133.732 164 126V74C164 66.268 157.732 60 150 60Z" 
                        stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.1"/>
                      <path d="M100 40C111.046 40 120 31.0457 120 20C120 8.9543 111.046 0 100 0C88.9543 0 80 8.9543 80 20C80 31.0457 88.9543 40 100 40Z" 
                        stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.1"/>
                      <path d="M56 80H144M56 100H144M56 120H120" 
                        stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.1" strokeLinecap="round"/>
                      <path d="M80 20L100 40L120 20" 
                        stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                  </div>
                  <div className="empty-content-elegant">
                    <h4 className="empty-title">
                      {activeRequestTab === 'all' ? 'No requests yet' :
                       activeRequestTab === 'pending' ? 'No pending requests' :
                       activeRequestTab === 'approved' ? 'No approved requests' :
                       'No rejected requests'}
                    </h4>
                    <p className="empty-description">
                      {activeRequestTab === 'all' ? 'Get started by creating your first gate pass request' :
                       activeRequestTab === 'pending' ? 'All requests have been processed or approved' :
                       activeRequestTab === 'approved' ? 'Approved requests will appear here' :
                       'Rejected requests will be shown here'}
                    </p>
                    {activeRequestTab === 'all' && (
                      <button className="create-btn-elegant" onClick={handleCreatePass}>
                        <svg className="plus-icon" viewBox="0 0 24 24" fill="none" width="18" height="18">
                          <path d="M12 5V19M5 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                        </svg>
                        Gate Pass Form
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="requests-grid-elegant">
                    {filteredRequests.map((request, index) => (
                      <div key={request.id || `request-${index}`} className="request-card-minimal">
                        {/* Card Header with Request Number and Status */}
                        <div className="card-header-minimal">
                          <div className="request-number-section">
                            <span className="request-prefix">REQUEST</span>
                            <span className="request-number">#{getRequestId(request) || `00${index + 1}`}</span>
                          </div>
                          <div className="timestamp-minimal">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" className="clock-icon">
                              <path d="M12 8V12L15 15M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" 
                                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                            <span className="time-text">Submitted recently</span>
                          </div>
                        </div>

                        {/* Status Badge */}
                        <div className={`status-badge-minimal status-${request.status}`}>
                          <span className="badge-dot"></span>
                          <span className="badge-text">
                            {request.status === 'pending_principal' ? 'PENDING' :
                             request.status === 'approved' ? 'APPROVED' : 'REJECTED'}
                          </span>
                        </div>

                        {/* Employee Information */}
                        <div className="employee-card-minimal">
                          <div className="employee-avatar-minimal">
                            {request.employee_name?.charAt(0)?.toUpperCase() || 'V'}
                          </div>
                          <div className="employee-info-minimal">
                            <h3 className="employee-name-minimal">{request.employee_name || 'Employee'}</h3>
                            <div className="employee-details-minimal">
                              <span className="department-tag">{request.department || 'CSE'}</span>
                              <span className="employee-id-minimal">ID: {request.employee_id || '1521'}</span>
                            </div>
                          </div>
                        </div>

                        {/* Purpose Section */}
                        <div className="purpose-card-minimal">
                          <div className="purpose-header-minimal">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="purpose-icon-minimal">
                              <path d="M12 11V16M12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12C21 16.9706 16.9706 21 12 21Z" 
                                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                            <span className="purpose-label-minimal">PURPOSE</span>
                          </div>
                          <p className="purpose-text-minimal">
                            {request.purpose || 'No purpose specified'}
                          </p>
                        </div>

                        {/* Details Grid */}
                        <div className="details-grid-minimal">
                          <div className="detail-item-minimal">
                            <div className="detail-icon-minimal">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                <path d="M8 7V3M16 7V3M7 11H17M5 21H19C20.1046 21 21 20.1046 21 19V7C21 5.89543 20.1046 5 19 5H5C3.89543 5 3 5.89543 3 7V19C3 20.1046 3.89543 21 5 21Z" 
                                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                              </svg>
                            </div>
                            <div className="detail-content-minimal">
                              <div className="detail-label-minimal">VISIT DATE</div>
                              <div className="detail-value-minimal">{formatDate(request.date)}</div>
                            </div>
                          </div>

                          <div className="detail-item-minimal">
                            <div className="detail-icon-minimal">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                <path d="M5 12H3M21 12H19M12 5V3M12 21V19M16.24 7.76C17.3325 8.85256 17.9741 10.3207 18 11.85C18.0259 13.3793 17.4418 14.8703 16.39 16M7.76 7.76C6.66745 8.85256 6.02587 10.3207 6 11.85C5.97414 13.3793 6.55818 14.8703 7.61 16" 
                                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                              </svg>
                            </div>
                            <div className="detail-content-minimal">
                              <div className="detail-label-minimal">APPLIED TIME</div>
                              <div className="detail-value-minimal">{formatTime(request.out_time)}</div>
                            </div>
                          </div>

                          <div className="detail-item-minimal">
                            <div className="detail-icon-minimal">
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                                <path d="M13 22H5C3.89543 22 3 21.1046 3 20V10C3 8.89543 3.89543 8 5 8H13C14.1046 8 15 8.89543 15 10V20C15 21.1046 14.1046 22 13 22Z" 
                                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                <path d="M17 16H19C20.1046 16 21 15.1046 21 14V4C21 2.89543 20.1046 2 19 2H11C9.89543 2 9 2.89543 9 4" 
                                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                              </svg>
                            </div>
                            <div className="detail-content-minimal">
                              <div className="detail-label-minimal">ENTRY TIME</div>
                              <div className="detail-value-minimal">{formatTime(request.in_time)}</div>
                            </div>
                          </div>
                        </div>

                        {/* QR Code and Code buttons for approved requests */}
                        {request.status === 'approved' && (
                          <div className="qr-code-actions">
                            <button 
                              className="qr-scan-btn"
                              onClick={() => handleShowQR(request)}
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                                <path d="M3 3H9V9H3V3Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                <path d="M15 3H21V9H15V3Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                <path d="M3 15H9V21H3V15Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                                <path d="M15 15H21V21H15V15Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                              </svg>
                              Scan QR
                            </button>
                            <button 
                              className="code-btn"
                              onClick={() => handleShowCode(request)}
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                                <path d="M4 7H20M4 12H20M4 17H13" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                              </svg>
                              Code
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* QR Code Modal */}
                  {showQRModal && selectedRequest && (
                    <div className="modal-overlay" onClick={closeModals}>
                      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                          <h3>Gate Pass QR Code</h3>
                          <button className="modal-close" onClick={closeModals}>×</button>
                        </div>
                        <div className="modal-body qr-body">
                          <div className="qr-container">
                            <QRCodeCanvas 
                              value={JSON.stringify({
                                id: selectedRequest.id,
                                empid: selectedRequest.employee_id,
                                name: selectedRequest.employee_name,
                                date: selectedRequest.date,
                                purpose: selectedRequest.purpose,
                                code: generateFourDigitCode()
                              })} 
                              size={200}
                              level="H"
                              includeMargin={true}
                              bgColor="#FFFFFF"
                              fgColor="#000000"
                            />
                          </div>
                          
                        </div>
                        <div className="modal-footer">
                          
                          <button className="close-btn" onClick={closeModals}>
                            Close
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 4-Digit Code Modal */}
                  {showCodeModal && selectedRequest && (
                    <div className="modal-overlay" onClick={closeModals}>
                      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                          <h3>Gate Pass Entry Code</h3>
                          <button className="modal-close" onClick={closeModals}>×</button>
                        </div>
                        <div className="modal-body code-body">
                          <div className="code-display">
                            <span className="code-digits">{generatedCode}</span>
                          </div>
                          
                        </div>
                        <div className="modal-footer">
                          <button className="close-btn" onClick={closeModals}>
                            Close
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;