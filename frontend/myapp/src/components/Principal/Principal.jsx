'use client';
import { useNavigate } from 'react-router-dom';
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import '../Principal/Principal.css';

// Popup Notification Component (same as in Hod dashboard)
const NotificationPopup = ({ message, onClose }) => {
  if (!message.text) return null;

  // Auto-close after 5 seconds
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
  const [refreshKey, setRefreshKey] = useState(0);
  const [message, setMessage] = useState({ type: '', text: '' }); // Add this state for popup
  
  const [user, setUser] = useState({
    name: "",
    role: "",
    email: "",
    empid: ""
  });
  
  const navigate = useNavigate();
  
  // Function to show popup messages
  const showMessage = (type, text) => {
    setMessage({ type, text });
  };

  // Close popup message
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
      
      // Show welcome message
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
  const [gatePassRequests, setGatePassRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  
  const API_BASE_URL = 'http://localhost:8000';
  

  // Fetch gate pass requests from API
  useEffect(() => {
    const fetchGatePassRequests = async () => {
      try {
        setLoadingRequests(true);
        const response = await axios.get(`${API_BASE_URL}/get-gatepass-requests/`);
        if (response.data.success) {
          setGatePassRequests(response.data.data);
        }
      } catch (error) {
        console.error('Error fetching gate pass requests:', error);
        showMessage('error', 'Failed to load gate pass requests');
      } finally {
        setLoadingRequests(false);
      }
    };

    fetchGatePassRequests();
  }, []);

  // Function to delete a gate pass request
  const handleDeleteRequest = async (id) => {
    if (window.confirm('Are you sure you want to delete this pass?')) {
      try {
        const response = await axios.delete(`${API_BASE_URL}/delete-gatepass-request/${id}/`);
        if (response.data.success) {
          // Remove from state
          setGatePassRequests(prev => prev.filter(req => req.id !== id));
          showMessage('success', 'Gate pass deleted successfully');
        }
      } catch (error) {
        console.error('Error deleting gate pass:', error);
        showMessage('error', 'Failed to delete gate pass');
      }
    }
  };

  // Simulate real-time updates
  useEffect(() => {
    const interval = setInterval(() => {
      setStats(prev => ({
        ...prev,
        totalActivePasses: Math.floor(Math.random() * 5) + 7
      }));
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  // Close sidebar when clicking outside on mobile
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sidebarOpen && !e.target.closest('.sidebar') && !e.target.closest('.hamburger-btn')) {
        setSidebarOpen(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [sidebarOpen]);

  // Close sidebar on escape key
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
    navigate('/request-two');
    setActiveTab('request-two');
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
    navigate('/request-two');
    setActiveTab('request-two');
  };

  const handleViewAnalytics = () => {
    showMessage('info', 'Opening Analytics Dashboard...');
  };

  const handleMonthClick = (month) => {
    showMessage('info', `Viewing details for ${month}`);
  };

  // Function to format date for display
  const formatDateForDisplay = (dateString) => {
    if (!dateString) return { month: 'JAN', day: '01' };
    
    const date = new Date(dateString);
    const month = date.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
    const day = date.getDate().toString().padStart(2, '0');
    const year = date.getFullYear();
    
    return { month, day, year };
  };

  // Fetch pending approvals and my requests
  const fetchPendingApprovals = async () => {
    if (!user.empid) return;
    
    try {
      const response = await axios.get(`${API_BASE_URL}/get-pending-approvals/`, {
        params: { empid: user.empid }
      });
      
      if (response.data.success) {
        const newPendingApprovals = response.data.data || [];
        setPendingApprovals(newPendingApprovals);
        
        // Show notification when new pending approvals arrive
        if (newPendingApprovals.length > 0) {
          if (newPendingApprovals.length > pendingApprovals.length) {
            showMessage('Notification', `You have ${newPendingApprovals.length} new pending approvals!`);
          }
        }
      }
    } catch (error) {
      console.error('Error fetching pending approvals:', error);
      showMessage('error', 'Failed to load pending approvals');
    }
  };

  const fetchMyRequests = async () => {
    if (!user.empid) return;
    
    try {
      const response = await axios.get(`${API_BASE_URL}/get-my-requests/`, {
        params: { empid: user.empid }
      });
      
      if (response.data.success) {
        setMyRequests(response.data.data || []);
      }
    } catch (error) {
      console.error('Error fetching my requests:', error);
      showMessage('error', 'Failed to load your requests');
    }
  };

  // Call these on component mount and when user changes
  useEffect(() => {
    if (user.empid) {
      fetchPendingApprovals();
      fetchMyRequests();
    }
  }, [user.empid, refreshKey]);

  // Add a refresh function
  const refreshData = () => {
    setRefreshKey(prev => prev + 1);
    showMessage('info', 'Refreshing data...');
  };

  useEffect(() => {
  const fetchNotifications = async () => {
    const res = await API.get('/principal-notifications/');
    setNotifications(res.data);
  };

  fetchNotifications();
}, []);


  return (
    <div className="dashboard-container">
      {/* Notification Popup */}
      <NotificationPopup message={message} onClose={closeMessage} />
      
      {/* Overlay for mobile */}
      <div 
        className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Hamburger Button */}
      <button 
        className={`hamburger-btn ${sidebarOpen ? 'active' : ''}`}
        onClick={toggleSidebar}
        aria-label="Toggle menu"
      >
        <span className="hamburger-line"></span>
        <span className="hamburger-line"></span>
        <span className="hamburger-line"></span>
      </button>

      {/* Sidebar */}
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
              navigate('/notifications1'); // Navigate to notifications page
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
              setActiveTab('otp5');
              navigate('/otp5', {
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
          
          <button 
            className={`nav-item ${activeTab === 'create-user' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('create-user1');
              navigate('/create-user1');
              setSidebarOpen(false);
            }}
          >
            <span className="nav-icon">👤</span>
            Manage User
          </button>
          
          <button 
            className={`nav-item ${activeTab === 'department' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('department-two');
              navigate('/department-two');
              setSidebarOpen(false);
            }}
          >
            <span className="nav-icon">🏢</span>
            Manage Department
          </button>
        </nav>

        <button className="logout-btn" onClick={handleLogout}>
          <span className="logout-icon">🚪</span>
          Logout
        </button>
      </div>

      {/* Main Content */}
      <div className="main-content">
        {/* Header */}
        {/* Header */}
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

        {/* Dashboard Content */}
        <div className="dashboard-content">
          {/* Welcome Section */}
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

          {/* Dashboard Grid */}
          <div className="dashboard-grid">
            {/* Monthly Pass Consumption */}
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

            {/* Annual Overview */}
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

            {/* Quick Actions */}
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

            {/* Recent Notifications */}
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
        </div>
      </div>
    </div>
  );
};

export default Dashboard;