'use client';
import { useNavigate } from 'react-router-dom';
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import '../Admin/Admin.css';
import { QRCodeCanvas } from 'qrcode.react';

const Dashboard = () => {
  const [user, setUser] = useState({
    name: "",
    role: "",
    email: "",
    empid: ""
  });
  const navigate = useNavigate();
  
  // QR and Code modal states
  const [showQRModal, setShowQRModal] = useState(false);
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [generatedCode, setGeneratedCode] = useState('');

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
  
  // New state variables for the requests section
  const [myRequests, setMyRequests] = useState([]);
  const [activeRequestTab, setActiveRequestTab] = useState('all');
  const [filteredRequests, setFilteredRequests] = useState([]);
  
  const API_BASE_URL = 'http://localhost:8000';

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

  // Format date for display
  const formatDate = (dateString) => {
    if (!dateString) return 'Not set';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
      day: '2-digit', 
      month: 'short', 
      year: 'numeric' 
    });
  };

  // Format time for display
  const formatTime = (timeString) => {
    if (!timeString) return 'Not set';
    // Remove seconds if present
    const time = timeString.split(':').slice(0, 2).join(':');
    return time;
  };

  // Get request ID
  const getRequestId = (request) => {
    return request.id || request.request_id || request.database_id || request._id || 'N/A';
  };

  // Function to determine if request belongs to current admin
  const isMyRequest = (request, adminEmpid) => {
    console.log('Checking request:', request);
    console.log('Admin empid:', adminEmpid);
    
    // Check if request has submitted_by object with empid
    if (request.submitted_by && request.submitted_by.empid === adminEmpid) {
      console.log('Match found: submitted_by.empid');
      return true;
    }
    
    // Check if request has submitted_by_empid field
    if (request.submitted_by_empid === adminEmpid) {
      console.log('Match found: submitted_by_empid');
      return true;
    }
    
    // Check requester_empid field
    if (request.requester_empid === adminEmpid) {
      console.log('Match found: requester_empid');
      return true;
    }
    
    // Check empid field
    if (request.empid === adminEmpid) {
      console.log('Match found: empid');
      return true;
    }
    
    // Check created_by field
    if (request.created_by === adminEmpid) {
      console.log('Match found: created_by');
      return true;
    }
    
    // Check if submitted_by is a string (could be the empid)
    if (typeof request.submitted_by === 'string' && request.submitted_by === adminEmpid) {
      console.log('Match found: submitted_by (string)');
      return true;
    }
    
    // Check if request was created by this admin (from localStorage)
    if (request.admin_empid === adminEmpid) {
      console.log('Match found: admin_empid (from localStorage)');
      return true;
    }
    
    console.log('No match found for this request');
    return false;
  };

  // Fetch ALL gate pass requests from API
  useEffect(() => {
    const fetchGatePassRequests = async () => {
      try {
        setLoadingRequests(true);
        
        // Get the logged-in admin's empid
        const storedUser = localStorage.getItem("currentUser");
        const parsedUser = storedUser ? JSON.parse(storedUser) : {};
        const adminEmpid = parsedUser.empid || '';
        
        if (!adminEmpid) {
          console.error('Admin empid not found');
          setLoadingRequests(false);
          return;
        }

        console.log('Fetching requests for admin:', adminEmpid);
        
        // Fetch ALL requests from API (this includes all statuses)
        const response = await axios.get(
          `${API_BASE_URL}/get-my-requests/?empid=${adminEmpid}`
        );

        
        if (response.data.success) {
          const allRequests = response.data.data || [];
          console.log('All requests from API:', allRequests);
          
          // Filter to show ONLY requests that belong to this admin
          const adminOwnRequests = allRequests.filter(request => 
            isMyRequest(request, adminEmpid)
          );
          
          console.log('Admin requests after filtering:', adminOwnRequests);
          
          // Also get requests from localStorage (for recently created ones)
          const localAdminRequests = JSON.parse(localStorage.getItem('adminSubmittedRequests') || '[]');
          console.log('Local storage requests:', localAdminRequests);
          
          // Combine API and local requests, removing duplicates
          const combinedRequests = [...adminOwnRequests];
          const seenIds = new Set();
          
          // Add API requests first
          adminOwnRequests.forEach(req => {
            const id = getRequestId(req);
            if (id && id !== 'N/A') seenIds.add(id);
          });
          
          // Add local requests that aren't in API
          localAdminRequests.forEach(localReq => {
            const localId = getRequestId(localReq);
            if (localId && localId !== 'N/A' && !seenIds.has(localId)) {
              // Add admin_empid to local request for filtering
              const enhancedReq = {
                ...localReq,
                admin_empid: adminEmpid // Mark as created by this admin
              };
              combinedRequests.unshift(enhancedReq);
              seenIds.add(localId);
            }
          });

          // Sort by date (newest first)
          combinedRequests.sort((a, b) => {
            const dateA = new Date(a.created_at || a.submission_date || a.date || a.timestamp || 0);
            const dateB = new Date(b.created_at || b.submission_date || b.date || b.timestamp || 0);
            return dateB - dateA;
          });

          console.log('Final combined requests:', combinedRequests);
          
          setGatePassRequests(combinedRequests);
          setMyRequests(combinedRequests);
          setFilteredRequests(combinedRequests);
        } else {
          console.error('API response not successful:', response.data);
          // Load only from localStorage
          const localAdminRequests = JSON.parse(localStorage.getItem('adminSubmittedRequests') || '[]');
          // Add admin_empid to local requests
          const enhancedLocalRequests = localAdminRequests.map(req => ({
            ...req,
            admin_empid: adminEmpid
          }));
          setGatePassRequests(enhancedLocalRequests);
          setMyRequests(enhancedLocalRequests);
          setFilteredRequests(enhancedLocalRequests);
        }
      } catch (error) {
        console.error('Error fetching gate pass requests:', error);
        // Load only from localStorage
        const storedUser = localStorage.getItem("currentUser");
        const parsedUser = storedUser ? JSON.parse(storedUser) : {};
        const adminEmpid = parsedUser.empid || '';
        const localAdminRequests = JSON.parse(localStorage.getItem('adminSubmittedRequests') || '[]');
        // Add admin_empid to local requests
        const enhancedLocalRequests = localAdminRequests.map(req => ({
          ...req,
          admin_empid: adminEmpid
        }));
        setGatePassRequests(enhancedLocalRequests);
        setMyRequests(enhancedLocalRequests);
        setFilteredRequests(enhancedLocalRequests);
      } finally {
        setLoadingRequests(false);
      }
    };

    fetchGatePassRequests();
    
    // Set up polling to refresh data every 30 seconds
    const intervalId = setInterval(fetchGatePassRequests, 30000);
    return () => clearInterval(intervalId);
  }, []);

  // Filter requests based on active tab
  useEffect(() => {
    if (activeRequestTab === 'all') {
      // Show ALL requests created by admin (including pending_principal, approved, rejected)
      setFilteredRequests(myRequests);
    } else if (activeRequestTab === 'pending') {
      // Show requests that are pending principal approval
      setFilteredRequests(myRequests.filter(req => 
        req.status === "pending_principal" || req.status === "pending"
      ));
    } else if (activeRequestTab === 'approved') {
      // Show approved requests
      setFilteredRequests(myRequests.filter(req => req.status === "approved"));
    } else if (activeRequestTab === 'rejected') {
      // Show rejected requests
      setFilteredRequests(myRequests.filter(req => req.status === "rejected"));
    }
  }, [activeRequestTab, myRequests]);

  // Listen for localStorage changes
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'adminSubmittedRequests') {
        console.log('LocalStorage changed: adminSubmittedRequests');
        
        const storedUser = localStorage.getItem("currentUser");
        const parsedUser = storedUser ? JSON.parse(storedUser) : {};
        const adminEmpid = parsedUser.empid || '';
        
        const localAdminRequests = JSON.parse(e.newValue || '[]');
        // Add admin_empid to local requests
        const enhancedLocalRequests = localAdminRequests.map(req => ({
          ...req,
          admin_empid: adminEmpid
        }));
        
        // Merge with existing requests
        setMyRequests(prev => {
          const merged = [...prev];
          const seenIds = new Set();
          
          // Track existing IDs
          merged.forEach(req => {
            const id = getRequestId(req);
            if (id && id !== 'N/A') seenIds.add(id);
          });
          
          // Add new local requests
          enhancedLocalRequests.forEach(localReq => {
            const localId = getRequestId(localReq);
            if (localId && localId !== 'N/A' && !seenIds.has(localId)) {
              merged.unshift(localReq);
              seenIds.add(localId);
            }
          });
          
          return merged;
        });
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Refresh data function
  const refreshData = async () => {
    try {
      setLoadingRequests(true);
      
      // Get the logged-in admin's empid
      const storedUser = localStorage.getItem("currentUser");
      const parsedUser = storedUser ? JSON.parse(storedUser) : {};
      const adminEmpid = parsedUser.empid || '';
      
      if (!adminEmpid) {
        alert('Admin empid not found. Please log in again.');
        setLoadingRequests(false);
        return;
      }

      console.log('Refreshing data for admin:', adminEmpid);
      
      // Fetch ALL requests from API
      const response = await axios.get(
        `${API_BASE_URL}/get-my-requests/?empid=${adminEmpid}`
      );

      
      if (response.data.success) {
        const allRequests = response.data.data || [];
        console.log('All API requests:', allRequests);
        
        // Filter to show ONLY requests that belong to this admin
        const adminOwnRequests = allRequests.filter(request => 
          isMyRequest(request, adminEmpid)
        );
        
        console.log('Filtered admin requests:', adminOwnRequests);
        
        // Combine with local requests
        const localAdminRequests = JSON.parse(localStorage.getItem('adminSubmittedRequests') || '[]');
        const combinedRequests = [...adminOwnRequests];
        const seenIds = new Set();
        
        // Add API requests
        adminOwnRequests.forEach(req => {
          const id = getRequestId(req);
          if (id && id !== 'N/A') seenIds.add(id);
        });
        
        // Add local requests that aren't in API
        localAdminRequests.forEach(localReq => {
          const localId = getRequestId(localReq);
          if (localId && localId !== 'N/A' && !seenIds.has(localId)) {
            // Add admin_empid to local request
            const enhancedReq = {
              ...localReq,
              admin_empid: adminEmpid
            };
            combinedRequests.unshift(enhancedReq);
            seenIds.add(localId);
          }
        });

        // Sort by date (newest first)
        combinedRequests.sort((a, b) => {
          const dateA = new Date(a.created_at || a.submission_date || a.date || a.timestamp || 0);
          const dateB = new Date(b.created_at || b.submission_date || b.date || b.timestamp || 0);
          return dateB - dateA;
        });

        console.log('Final combined requests after refresh:', combinedRequests);
        
        setGatePassRequests(combinedRequests);
        setMyRequests(combinedRequests);
        setFilteredRequests(combinedRequests);
        alert('Data refreshed successfully!');
      } else {
        alert('Failed to fetch data from server');
      }
    } catch (error) {
      console.error('Error refreshing data:', error);
      alert('Failed to refresh data');
    } finally {
      setLoadingRequests(false);
    }
  };

  // Function to delete a gate pass request
  const handleDeleteRequest = async (id) => {
    if (window.confirm('Are you sure you want to delete this pass? This action cannot be undone.')) {
      try {
        const response = await axios.delete(`${API_BASE_URL}/delete-gatepass-request/${id}/`);
        if (response.data.success) {
          // Remove from state
          setGatePassRequests(prev => prev.filter(req => getRequestId(req) !== id));
          setMyRequests(prev => prev.filter(req => getRequestId(req) !== id));
          setFilteredRequests(prev => prev.filter(req => getRequestId(req) !== id));
          
          // Also remove from localStorage if it exists there
          const localRequests = JSON.parse(localStorage.getItem('adminSubmittedRequests') || '[]');
          const updatedLocalRequests = localRequests.filter(req => getRequestId(req) !== id);
          localStorage.setItem('adminSubmittedRequests', JSON.stringify(updatedLocalRequests));
          
          alert('Gate pass deleted successfully');
        }
      } catch (error) {
        console.error('Error deleting gate pass:', error);
        alert('Failed to delete gate pass');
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
    localStorage.clear();
    navigate('/');
    setActiveTab('Login');
    setSidebarOpen(false);
  };

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const handleNavClick = (tab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  const handleToRequestForm = () => {
    navigate('/request');
    setActiveTab('request');
    setSidebarOpen(false);
  };

  const markNotificationAsRead = (id) => {
    setNotifications(notifications.map(notif => 
      notif.id === id ? { ...notif, read: true } : notif
    ));
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  const handleCreatePass = () => {
    navigate('/request');
    setActiveTab('request-form');
  };

  const handleViewAnalytics = () => {
    alert('Opening Analytics Dashboard...');
  };

  const handleMonthClick = (month) => {
    alert(`Viewing details for ${month}`);
  };

  return (
    <div className="dashboard-container">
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
            className={`nav-item ${activeTab === 'change-password' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('otp1');
              navigate('/otp1', {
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
              setActiveTab('create-user');
              navigate('/create-user');
              setSidebarOpen(false);
            }}
          >
            <span className="nav-icon">👤</span>
            Manage User
          </button>
          
          <button 
            className={`nav-item ${activeTab === 'department' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('department');
              navigate('/department');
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
                <button className="action-btn">
                  <span className="action-icon">📋</span>
                  Generate QR
                </button>
                <button className="action-btn">
                  <span className="action-icon">👥</span>
                  Add Visitor
                </button>
                <button className="action-btn">
                  <span className="action-icon">📤</span>
                  Export Data
                </button>
                <button className="action-btn">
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
                    <h2 className="card-title-elegant">My Gate Pass Requests</h2>
                    <p className="card-subtitle-elegant">All requests created by you - including forwarded, approved, and rejected</p>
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
                          {myRequests.filter(r => r.status === "pending_principal" || r.status === "pending").length}
                        </div>
                        <div className="stat-label-elegant">With Principal</div>
                      </div>
                    </div>

                    <div className="stat-item-elegant">
                      <div className="stat-icon-wrapper approved-stat">
                        <svg viewBox="0 0 24 24" fill="none" width="20" height="20">
                          <path d="M9 12L11 14L15 10M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" 
                            stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </div>
                      <div className="stat-content-elegant">
                        <div className="stat-number-elegant approved-count">
                          {myRequests.filter(r => r.status === "approved").length}
                        </div>
                        <div className="stat-label-elegant">Approved</div>
                      </div>
                    </div>

                    <div className="stat-item-elegant">
                      <div className="stat-icon-wrapper rejected-stat">
                        <svg viewBox="0 0 24 24" fill="none" width="20" height="20">
                          <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      </div>
                      <div className="stat-content-elegant">
                        <div className="stat-number-elegant rejected-count">
                          {myRequests.filter(r => r.status === "rejected").length}
                        </div>
                        <div className="stat-label-elegant">Rejected</div>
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
                  <span className="tab-label">All Requests</span>
                  <span className="tab-badge-elegant">{myRequests.length}</span>
                </button>
                <button 
                  className={`filter-tab-elegant ${activeRequestTab === 'pending' ? 'active' : ''}`}
                  onClick={() => setActiveRequestTab('pending')}
                >
                  <span className="tab-label">With Principal</span>
                  <span className="tab-badge-elegant pending-badge">
                    {myRequests.filter(r => r.status === "pending_principal" || r.status === "pending").length}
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
                      {activeRequestTab === 'all' ? 'No requests created yet' :
                      activeRequestTab === 'pending' ? 'No requests with principal' :
                      activeRequestTab === 'approved' ? 'No approved requests' :
                      'No rejected requests'}
                    </h4>
                    <p className="empty-description">
                      {activeRequestTab === 'all' ? 'Get started by creating your first gate pass request' :
                      activeRequestTab === 'pending' ? 'No requests are currently with the principal for approval' :
                      activeRequestTab === 'approved' ? 'No requests have been approved yet' :
                      'No requests have been rejected yet'}
                    </p>
                    {activeRequestTab === 'all' && (
                      <button className="create-btn-elegant" onClick={handleCreatePass}>
                        <svg className="plus-icon" viewBox="0 0 24 24" fill="none" width="18" height="18">
                          <path d="M12 5V19M5 12H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                        </svg>
                        Gate pass Form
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
                            <span className="time-text">{formatDate(request.date)}</span>
                          </div>
                        </div>

                        {/* Status Badge */}
                        <div className={`status-badge-minimal status-${request.status}`}>
                          <span className="badge-dot"></span>
                          <span className="badge-text">
                            {request.status === 'pending_principal' || request.status === 'pending' ? 'WITH PRINCIPAL' :
                            request.status === 'approved' ? 'APPROVED' : 
                            request.status === 'rejected' ? 'REJECTED' : 
                            'SUBMITTED'}
                          </span>
                        </div>

                        {/* Employee Information */}
                        <div className="employee-card-minimal">
                          <div className="employee-avatar-minimal">
                            {request.employee_name?.charAt(0)?.toUpperCase() || 
                             request.visitor_name?.charAt(0)?.toUpperCase() || 'V'}
                          </div>
                          <div className="employee-info-minimal">
                            <h3 className="employee-name-minimal">
                              {request.employee_name || request.visitor_name || 'Visitor'}
                            </h3>
                            <div className="employee-details-minimal">
                              <span className="department-tag">{request.department || 'Administration'}</span>
                              <span className="employee-id-minimal">ID: {request.employee_id || request.visitor_id || 'N/A'}</span>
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
                                empid: selectedRequest.employee_id || selectedRequest.empid,
                                name: selectedRequest.employee_name || selectedRequest.visitor_name,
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