import { useNavigate } from 'react-router-dom';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import '../Security/Security.css';

const Security = () => {
  const [user, setUser] = useState({ 
    name: 'Loading...', 
    role: '', 
    empid: '',
    email: ''
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [fetchingPasses, setFetchingPasses] = useState(false);
  
  // State for QR scanner
  const [showCamera, setShowCamera] = useState(false);
  const [activePassId, setActivePassId] = useState(null);
  const [activePassType, setActivePassType] = useState(null);
  const [verificationMessage, setVerificationMessage] = useState('');
  const [verificationType, setVerificationType] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  
  // State for OTP popup
  const [showOTPPopup, setShowOTPPopup] = useState(false);
  const [otpPassId, setOtpPassId] = useState(null);
  const [otpType, setOtpType] = useState('');
  const [otpInput, setOtpInput] = useState('');
  
  // State for search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResult, setSearchResult] = useState(null);
  const [showSearchResult, setShowSearchResult] = useState(false);
  const [searchError, setSearchError] = useState('');
  
  // Visitor passes data - will be populated from API
  const [visitorPasses, setVisitorPasses] = useState([]);

  const [stats, setStats] = useState({
    totalActivePasses: 0,
    visitorsToday: 0,
    pendingPasses: 0,
    successRate: 98
  });

  const navigate = useNavigate();

  // Authentication check
  useEffect(() => {
    console.log("Security Dashboard - Checking authentication");
    
    const checkAuth = () => {
      try {
        const currentUserStr = localStorage.getItem('currentUser');
        
        if (currentUserStr) {
          const currentUser = JSON.parse(currentUserStr);
          console.log("Security dashboard - currentUser found:", currentUser);
          
          const userRole = (currentUser.role || '').toLowerCase();
          if (userRole !== 'security') {
            console.log(`User has role '${userRole}', not 'security'. Redirecting to login.`);
            navigate('/');
            return false;
          }
          
          setUser({
            name: currentUser.name || currentUser.empid || 'User',
            role: currentUser.role || 'Security',
            empid: currentUser.empid || '',
            email: currentUser.email || ''
          });
          
          if (currentUser.empid) localStorage.setItem('empid', currentUser.empid);
          if (currentUser.name) localStorage.setItem('username', currentUser.name);
          if (currentUser.role) localStorage.setItem('role', currentUser.role);
          if (currentUser.email) localStorage.setItem('email', currentUser.email);
          
          setAuthChecked(true);
          return true;
        }
        
        const empid = localStorage.getItem('empid');
        const role = localStorage.getItem('role');
        
        if (empid) {
          const userRole = (role || '').toLowerCase();
          
          if (userRole !== 'security') {
            console.log(`User has role '${userRole}', not 'security'. Redirecting to login.`);
            navigate('/');
            return false;
          }
          
          setUser({
            name: localStorage.getItem('username') || empid,
            role: role || 'Security',
            empid: empid,
            email: localStorage.getItem('email') || ''
          });
          
          setAuthChecked(true);
          return true;
        }
        
        console.log("No user data found in localStorage, redirecting to login");
        navigate('/');
        return false;
        
      } catch (error) {
        console.error('Error checking authentication:', error);
        navigate('/');
        return false;
      }
    };
    
    checkAuth();
  }, [navigate]);

  // Fetch active passes from backend
  const fetchActivePasses = useCallback(async () => {
    if (!authChecked) return;
    
    try {
      setFetchingPasses(true);
      const response = await fetch('http://127.0.0.1:8000/get-active-passes/');
      
      if (response.ok) {
        const data = await response.json();
        console.log("Active passes fetched:", data);
        
        if (data.status === 'success') {
          // Transform API data to include all required fields
          const transformedPasses = data.data.map(pass => ({
            id: pass.id,
            name: pass.employee_name || pass.visitor_name || 'Visitor',
            passNumber: `#${String(pass.id).padStart(3, '0')}`,
            date: pass.visit_date || pass.date || new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).toUpperCase(),
            outTime: pass.out_time || pass.outTime || '--:--',
            inTime: pass.in_time || pass.inTime || '--:--',
            status: pass.status === 'approved' ? 'pending' : pass.status,
            qrCode: pass.qr_code || `QR-${pass.id}`,
            otpCode: pass.otp_code || '1234',
            leaveDuration: 60,
            timeRemaining: pass.status === 'active' ? 35 : null,
            timerStarted: pass.status === 'active',
            department: pass.department || pass.department_name || 'Not specified',
            employee_id: pass.employee_id || pass.empid || pass.visitor_id || 'N/A',
            applied_time: pass.out_time || pass.applied_time || pass.created_at || '--:--',
            purpose: pass.purpose || 'Gate Pass',
            visitor_type: pass.visitor_type || 'Visitor',
            reason: pass.purpose || pass.reason || 'Not specified'
          }));
          
          setVisitorPasses(transformedPasses);
        }
      } else {
        console.error("Failed to fetch passes:", response.status);
      }
    } catch (error) {
      console.error('Error fetching active passes:', error);
    } finally {
      setFetchingPasses(false);
    }
  }, [authChecked]);

  // Call fetchPasses when auth is checked
  useEffect(() => {
    if (authChecked) {
      fetchActivePasses();
      
      // Set up polling to refresh every 30 seconds
      const interval = setInterval(fetchActivePasses, 30000);
      return () => clearInterval(interval);
    }
  }, [authChecked, fetchActivePasses]);

  // Fetch additional user details
  useEffect(() => {
    if (!authChecked || !user.empid) return;
    
    const fetchUserDetails = async () => {
      try {
        const response = await fetch(`http://127.0.0.1:8000/get-user-details/${user.empid}/`);
        
        if (response.ok) {
          const userData = await response.json();
          
          if (userData.status) {
            const userName = userData.data.empname || 
                           userData.data.name || 
                           userData.data.username || 
                           user.name;
            
            const userRole = userData.data.role || user.role;
            const userEmail = userData.data.email || user.email;
            
            setUser(prev => ({
              ...prev,
              name: userName,
              role: userRole.charAt(0).toUpperCase() + userRole.slice(1),
              email: userEmail
            }));
            
            localStorage.setItem('username', userName);
            localStorage.setItem('role', userRole);
            if (userEmail) localStorage.setItem('email', userEmail);
            
            try {
              const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
              currentUser.name = userName;
              currentUser.role = userRole;
              currentUser.email = userEmail;
              localStorage.setItem('currentUser', JSON.stringify(currentUser));
            } catch (e) {
              console.warn("Could not update currentUser:", e);
            }
          }
        }
      } catch (apiError) {
        console.warn("Could not fetch user details from API:", apiError);
      }
    };

    fetchUserDetails();
  }, [authChecked, user.empid]);

  // Timer effect for active passes
  useEffect(() => {
    const timer = setInterval(() => {
      setVisitorPasses(prevPasses => 
        prevPasses.map(pass => {
          if (pass.status === 'active' && pass.timeRemaining > 0) {
            const newTimeRemaining = pass.timeRemaining - 1;
            
            if (newTimeRemaining <= 0) {
              return {
                ...pass,
                status: 'expired',
                timeRemaining: 0,
                timerStarted: false
              };
            }
            
            return {
              ...pass,
              timeRemaining: newTimeRemaining
            };
          }
          return pass;
        })
      );
    }, 60000);

    return () => clearInterval(timer);
  }, []);

  // Update stats
  useEffect(() => {
    setStats({
      totalActivePasses: visitorPasses.filter(p => p.status === 'active').length,
      visitorsToday: visitorPasses.length,
      pendingPasses: visitorPasses.filter(p => p.status === 'pending').length,
      successRate: 98
    });
  }, [visitorPasses]);

  const toggleSidebar = useCallback(() => {
    setSidebarOpen(prev => !prev);
  }, []);

  const handleNavClick = useCallback((tab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  }, []);

  const handleLogout = useCallback(() => {
    setLoading(true);
    localStorage.removeItem('empid');
    localStorage.removeItem('username');
    localStorage.removeItem('role');
    localStorage.removeItem('email');
    localStorage.removeItem('currentUser');
    
    setTimeout(() => {
      navigate('/');
      setLoading(false);
    }, 300);
  }, [navigate]);

  const handleChangePassword = useCallback(() => {
    if (!user.empid) {
      alert("Employee ID not found. Please login again.");
      return;
    }
    
    navigate('/sotp', {
      state: {
        empid: user.empid,
        email: user.email || '',
        username: user.name,
        empname: user.name,
        role: user.role,
        source: 'password-change',
        department: ''
      }
    });
    setActiveTab('change-password');
    setSidebarOpen(false);
  }, [navigate, user.empid, user.email, user.name, user.role]);

  const currentDate = useMemo(() => {
    return new Date().toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  }, []);

  const currentTime = useMemo(() => {
    return new Date().toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  }, []);

  // Filter passes based on status
  const filteredPasses = useMemo(() => {
    if (filterStatus === 'all') return visitorPasses;
    return visitorPasses.filter(pass => pass.status === filterStatus);
  }, [visitorPasses, filterStatus]);

  // Format time remaining
  const formatTimeRemaining = useCallback((minutes) => {
    if (!minutes && minutes !== 0) return '--:--';
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
  }, []);

  // Get current time for out/in
  const getCurrentTimeString = useCallback(() => {
    const now = new Date();
    return now.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: false 
    });
  }, []);

  // Update pass timing in backend
  const updatePassTiming = useCallback(async (passId, action, time) => {
    try {
      const response = await fetch('http://127.0.0.1:8000/update-pass-timing/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          pass_id: passId,
          action: action,
          time: time
        }),
      });
      
      const data = await response.json();
      return response.ok && data.status === 'success';
    } catch (error) {
      console.error(`Error updating ${action}-time:`, error);
      return false;
    }
  }, []);

  // Handle QR scan for out-time
  const handleQRScanOut = useCallback(async (passId) => {
    const pass = visitorPasses.find(p => p.id === passId);
    if (!pass) return;
    
    if (pass.status === 'pending') {
      const currentTimeStr = getCurrentTimeString();
      
      const success = await updatePassTiming(passId, 'out', currentTimeStr);
      
      if (success) {
        setVisitorPasses(prev => prev.map(p => 
          p.id === passId 
            ? { 
                ...p, 
                status: 'active',
                outTime: currentTimeStr,
                timeRemaining: p.leaveDuration,
                timerStarted: true
              }
            : p
        ));
        
        setVerificationMessage(`✅ Out-time recorded: ${currentTimeStr}. 1-hour timer started.`);
        setVerificationType('success');
      } else {
        setVerificationMessage('❌ Failed to record out-time');
        setVerificationType('error');
      }
      
      setTimeout(() => setVerificationMessage(''), 5000);
    }
  }, [visitorPasses, getCurrentTimeString, updatePassTiming]);

  // Handle QR scan for in-time
  const handleQRScanIn = useCallback(async (passId) => {
    const pass = visitorPasses.find(p => p.id === passId);
    if (!pass) return;
    
    if (pass.status === 'active') {
      const currentTimeStr = getCurrentTimeString();
      
      const success = await updatePassTiming(passId, 'in', currentTimeStr);
      
      if (success) {
        setVisitorPasses(prev => prev.map(p => 
          p.id === passId 
            ? { 
                ...p, 
                status: 'completed',
                inTime: currentTimeStr,
                timeRemaining: 0,
                timerStarted: false
              }
            : p
        ));
        
        setVerificationMessage(`✅ In-time recorded: ${currentTimeStr}. Visit completed.`);
        setVerificationType('success');
      } else {
        setVerificationMessage('❌ Failed to record in-time');
        setVerificationType('error');
      }
      
      setTimeout(() => setVerificationMessage(''), 5000);
    }
  }, [visitorPasses, getCurrentTimeString, updatePassTiming]);

  // Verify OTP with backend
  const verifyOTP = useCallback(async (passId, enteredCode) => {
    try {
      const response = await fetch('http://127.0.0.1:8000/verify-otp1/', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          pass_id: passId,
          otp: enteredCode
        }),
      });
      
      const data = await response.json();
      return response.ok && data.status === 'success';
    } catch (error) {
      console.error('Error verifying OTP:', error);
      return false;
    }
  }, []);

  // Handle manual code verification for out-time
  const handleManualCodeOut = useCallback(async (passId, enteredCode) => {
    const pass = visitorPasses.find(p => p.id === passId);
    if (!pass) return;
    
    const isValid = await verifyOTP(passId, enteredCode);
    
    if (isValid) {
      const currentTimeStr = getCurrentTimeString();
      
      const success = await updatePassTiming(passId, 'out', currentTimeStr);
      
      if (success) {
        setVisitorPasses(prev => prev.map(p => 
          p.id === passId 
            ? { 
                ...p, 
                status: 'active',
                outTime: currentTimeStr,
                timeRemaining: p.leaveDuration,
                timerStarted: true
              }
            : p
        ));
        
        setVerificationMessage(`✅ OTP verified! Out-time: ${currentTimeStr}. 1-hour timer started.`);
        setVerificationType('success');
        setOtpInput('');
        setShowOTPPopup(false);
        setOtpPassId(null);
      } else {
        setVerificationMessage('❌ Failed to record out-time');
        setVerificationType('error');
      }
    } else {
      setVerificationMessage('❌ Invalid OTP code. Please try again.');
      setVerificationType('error');
    }
    
    setTimeout(() => setVerificationMessage(''), 5000);
  }, [visitorPasses, getCurrentTimeString, updatePassTiming, verifyOTP]);

  // Handle manual code verification for in-time
  const handleManualCodeIn = useCallback(async (passId, enteredCode) => {
    const pass = visitorPasses.find(p => p.id === passId);
    if (!pass) return;
    
    const isValid = await verifyOTP(passId, enteredCode);
    
    if (isValid) {
      const currentTimeStr = getCurrentTimeString();
      
      const success = await updatePassTiming(passId, 'in', currentTimeStr);
      
      if (success) {
        setVisitorPasses(prev => prev.map(p => 
          p.id === passId 
            ? { 
                ...p, 
                status: 'completed',
                inTime: currentTimeStr,
                timeRemaining: 0,
                timerStarted: false
              }
            : p
        ));
        
        setVerificationMessage(`✅ OTP verified! In-time: ${currentTimeStr}. Visit completed.`);
        setVerificationType('success');
        setOtpInput('');
        setShowOTPPopup(false);
        setOtpPassId(null);
      } else {
        setVerificationMessage('❌ Failed to record in-time');
        setVerificationType('error');
      }
    } else {
      setVerificationMessage('❌ Invalid OTP code. Please try again.');
      setVerificationType('error');
    }
    
    setTimeout(() => setVerificationMessage(''), 5000);
  }, [visitorPasses, getCurrentTimeString, updatePassTiming, verifyOTP]);

  // Open camera scanner
  const handleOpenCamera = useCallback((passId, type) => {
    setActivePassId(passId);
    setActivePassType(type);
    setShowCamera(true);
  }, []);

  // Close camera
  const handleCloseCamera = useCallback(() => {
    setShowCamera(false);
    setActivePassId(null);
    setActivePassType(null);
  }, []);

  // Simulate QR scan (for demo purposes)
  const handleSimulateScan = useCallback(() => {
    if (activePassId && activePassType) {
      if (activePassType === 'out') {
        handleQRScanOut(activePassId);
      } else if (activePassType === 'in') {
        handleQRScanIn(activePassId);
      }
      setShowCamera(false);
      setActivePassId(null);
      setActivePassType(null);
    }
  }, [activePassId, activePassType, handleQRScanOut, handleQRScanIn]);

  // Open OTP popup
  const handleOpenOTPPopup = useCallback((passId, type) => {
    setOtpPassId(passId);
    setOtpType(type);
    setOtpInput('');
    setShowOTPPopup(true);
  }, []);

  // Close OTP popup
  const handleCloseOTPPopup = useCallback(() => {
    setShowOTPPopup(false);
    setOtpPassId(null);
    setOtpType('');
    setOtpInput('');
  }, []);

  // Handle OTP submit from popup
  const handleOTPSubmit = useCallback(() => {
    if (otpInput.length === 4) {
      if (otpType === 'out') {
        handleManualCodeOut(otpPassId, otpInput);
      } else if (otpType === 'in') {
        handleManualCodeIn(otpPassId, otpInput);
      }
    } else {
      setVerificationMessage('❌ Please enter 4-digit OTP code');
      setVerificationType('error');
      setTimeout(() => setVerificationMessage(''), 3000);
    }
  }, [otpInput, otpType, otpPassId, handleManualCodeOut, handleManualCodeIn]);

  // Handle filter change
  const handleFilterChange = useCallback((status) => {
    setFilterStatus(status);
  }, []);

  // Handle search input change - only 3 digits
  const handleSearchInputChange = useCallback((e) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 3);
    setSearchQuery(value);
    setShowSearchResult(false);
    setSearchError('');
  }, []);

  // Handle search submit - search in backend
  const handleSearchSubmit = useCallback(async () => {
    if (searchQuery.length !== 3) {
      setSearchError('Please enter exactly 3 digits');
      setShowSearchResult(false);
      return;
    }

    try {
      const response = await fetch(`http://127.0.0.1:8000/search-pass/?q=${searchQuery}`);
      
      if (response.ok) {
        const data = await response.json();
        if (data.status === 'success' && data.data.length > 0) {
          const found = data.data[0];
          setSearchResult({
            id: found.id,
            name: found.name,
            passNumber: `#${String(found.id).padStart(3, '0')}`,
            date: found.date,
            status: found.status,
            outTime: found.outTime,
            inTime: found.inTime,
            department: found.department,
            purpose: found.purpose
          });
          setShowSearchResult(true);
          setSearchError('');
          
          setTimeout(() => {
            setShowSearchResult(false);
            setSearchResult(null);
            setSearchQuery('');
          }, 8000);
        } else {
          setSearchError('No pass found with this number');
          setShowSearchResult(false);
          setSearchResult(null);
        }
      }
    } catch (error) {
      console.error('Error searching pass:', error);
      setSearchError('Search failed. Please try again.');
    }
  }, [searchQuery]);

  // Clear search
  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
    setShowSearchResult(false);
    setSearchResult(null);
    setSearchError('');
  }, []);

  // Get status color
  const getStatusColor = useCallback((status) => {
    switch(status) {
      case 'active': return '#10b981';
      case 'pending': return '#f59e0b';
      case 'expired': return '#ef4444';
      case 'completed': return '#3b82f6';
      default: return '#6b7280';
    }
  }, []);

  // Get status text
  const getStatusText = useCallback((status) => {
    switch(status) {
      case 'active': return 'Active';
      case 'pending': return 'Pending';
      case 'expired': return 'Expired';
      case 'completed': return 'Completed';
      default: return status;
    }
  }, []);

  // Format date to show like "FEB 18, 2026"
  const formatDisplayDate = useCallback((dateString) => {
    if (!dateString) return '';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric', 
        year: 'numeric' 
      }).toUpperCase();
    } catch (error) {
      return dateString;
    }
  }, []);

  // Don't render anything until auth is checked
  if (!authChecked) {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p>Loading security dashboard...</p>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      <div 
        className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <button 
        className={`hamburger-btn ${sidebarOpen ? 'active' : ''}`}
        onClick={toggleSidebar}
        aria-label="Toggle menu"
        disabled={loading}
      >
        <span className="hamburger-line"></span>
        <span className="hamburger-line"></span>
        <span className="hamburger-line"></span>
      </button>

      <div className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="app-logo">
            <div className="logo-circle">SP</div>
            <h2>Security Portal</h2>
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
            <p className="user-empid">{user.empid ? `ID: ${user.empid}` : ''}</p>
            {user.email && <p className="user-email">{user.email}</p>}
          </div>
        </div>

        <nav className="sidebar-nav">
          <button 
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => handleNavClick('dashboard')}
            disabled={loading}
          >
            <span className="nav-icon">📊</span>
            Dashboard
          </button>

          <button 
            className={`nav-item ${activeTab === 'change-password' ? 'active' : ''}`}
            onClick={handleChangePassword}
            disabled={loading || !user.empid}
          >
            <span className="nav-icon">🔑</span>
            Change Password
          </button>
        </nav>

        <button className="logout-btn" onClick={handleLogout} disabled={loading}>
          {loading ? (
            <>
              <span className="spinner"></span>
              Logging out...
            </>
          ) : (
            <>
              <span className="logout-icon">🚪</span>
              Logout
            </>
          )}
        </button>
      </div>

      <div className="main-content">
        <header className="dashboard-header">
          <div className="header-left">
            <h1>Welcome, {user.name} 👋</h1>
            <p className="welcome-text">Security Dashboard • Gate Pass Management</p>
            <div className="user-badge">
              <span className="badge-role">{user.role}</span>
              <span className="badge-id">ID: {user.empid || 'Not set'}</span>
              {user.email && <span className="badge-email">{user.email}</span>}
            </div>
          </div>
          <div className="header-right">
            <div className="date-time">
              <span className="date">{currentDate}</span>
              <span className="time">{currentTime}</span>
            </div>
          </div>
        </header>

        {/* Camera Modal */}
        {showCamera && (
          <div className="camera-modal">
            <div className="camera-modal-content">
              <div className="camera-modal-header">
                <h3>QR Code Scanner</h3>
                <button className="close-modal-btn" onClick={handleCloseCamera}>✕</button>
              </div>
              <div className="camera-preview-area">
                <div className="camera-viewfinder">
                  <div className="camera-icon-large">📷</div>
                  <div className="qr-scan-animation"></div>
                  <p>Position QR code within frame</p>
                </div>
              </div>
              <div className="camera-actions">
                <button className="simulate-scan-btn" onClick={handleSimulateScan}>
                  Simulate Scan
                </button>
                <button className="cancel-scan-btn" onClick={handleCloseCamera}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* OTP Popup Modal */}
        {showOTPPopup && (
          <div className="otp-popup-modal">
            <div className="otp-popup-content">
              <div className="otp-popup-header">
                <h3>Enter OTP Code</h3>
                <button className="close-popup-btn" onClick={handleCloseOTPPopup}>✕</button>
              </div>
              <div className="otp-popup-body">
                <div className="otp-popup-icon">🔐</div>
                <p className="otp-popup-instruction">
                  Enter the 4-digit code
                </p>
                <div className="otp-popup-input-container">
                  <input
                    type="text"
                    maxLength="4"
                    placeholder="• • • •"
                    value={otpInput}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '').slice(0, 4);
                      setOtpInput(value);
                    }}
                    className="otp-popup-input"
                    autoFocus
                  />
                </div>
                <div className="otp-popup-actions">
                  <button 
                    className="otp-popup-submit-btn"
                    onClick={handleOTPSubmit}
                    disabled={otpInput.length !== 4}
                  >
                    Verify
                  </button>
                  <button 
                    className="otp-popup-cancel-btn"
                    onClick={handleCloseOTPPopup}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Verification Message Toast */}
        {verificationMessage && (
          <div className={`verification-toast ${verificationType}`}>
            {verificationMessage}
          </div>
        )}

        <div className="dashboard-content">
          {/* Stats Cards */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon active-icon">🟢</div>
              <div className="stat-details">
                <span className="stat-value">{stats.totalActivePasses}</span>
                <span className="stat-label">Active Passes</span>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon today-icon">👥</div>
              <div className="stat-details">
                <span className="stat-value">{stats.visitorsToday}</span>
                <span className="stat-label">Today's Visitors</span>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon pending-icon">⏳</div>
              <div className="stat-details">
                <span className="stat-value">{stats.pendingPasses}</span>
                <span className="stat-label">Pending</span>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon success-icon">📊</div>
              <div className="stat-details">
                <span className="stat-value">{stats.successRate}%</span>
                <span className="stat-label">Success Rate</span>
              </div>
            </div>
          </div>

          {/* Search Section */}
          <div className="search-section">
            <div className="search-container">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                className="search-input"
                placeholder="Search by 3-digit pass number (e.g., 001)"
                value={searchQuery}
                onChange={handleSearchInputChange}
                maxLength="3"
                inputMode="numeric"
                pattern="[0-9]*"
              />
              <button 
                className="search-btn"
                onClick={handleSearchSubmit}
                disabled={searchQuery.length !== 3 || fetchingPasses}
              >
                Search
              </button>
              {searchQuery && (
                <button 
                  className="clear-search-btn"
                  onClick={handleClearSearch}
                  aria-label="Clear search"
                >
                  ✕
                </button>
              )}
            </div>
            
            {searchError && (
              <div className="search-error-message">
                {searchError}
              </div>
            )}
            
            {showSearchResult && searchResult && (
              <div className="search-result-card">
                <div className="search-result-header">
                  <h3>Pass Found</h3>
                  <button 
                    className="close-result-btn"
                    onClick={() => {
                      setShowSearchResult(false);
                      setSearchResult(null);
                      setSearchQuery('');
                    }}
                  >
                    ✕
                  </button>
                </div>
                <div className="search-result-content">
                  <div className="result-pass-number">{searchResult.passNumber}</div>
                  <div className="result-visitor-name">{searchResult.name}</div>
                  <div className="result-details">
                    <div className="result-detail-item">
                      <span className="detail-label">Date</span>
                      <span className="detail-value">{searchResult.date}</span>
                    </div>
                    <div className="result-detail-item">
                      <span className="detail-label">Status</span>
                      <span 
                        className="detail-status"
                        style={{ 
                          backgroundColor: getStatusColor(searchResult.status),
                          color: 'white'
                        }}
                      >
                        {getStatusText(searchResult.status)}
                      </span>
                    </div>
                    <div className="result-detail-item">
                      <span className="detail-label">Out Time</span>
                      <span className="detail-value">{searchResult.outTime || '--:--'}</span>
                    </div>
                    <div className="result-detail-item">
                      <span className="detail-label">In Time</span>
                      <span className="detail-value">{searchResult.inTime || '--:--'}</span>
                    </div>
                    {searchResult.department && (
                      <div className="result-detail-item">
                        <span className="detail-label">Department</span>
                        <span className="detail-value">{searchResult.department}</span>
                      </div>
                    )}
                    {searchResult.purpose && (
                      <div className="result-detail-item">
                        <span className="detail-label">Purpose</span>
                        <span className="detail-value">{searchResult.purpose}</span>
                      </div>
                    )}
                  </div>
                  <div className="result-actions">
                    <button 
                      className="result-view-btn"
                      onClick={() => alert(`Viewing details for ${searchResult.name}`)}
                    >
                      View Full Details
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Visitor Pass Cards Section */}
          <div className="visitor-passes-section">
            <div className="section-header">
              <h2>Visitor Passes</h2>
              <div className="filter-tabs">
                <button 
                  className={`filter-tab ${filterStatus === 'all' ? 'active' : ''}`}
                  onClick={() => handleFilterChange('all')}
                >
                  All <span className="filter-count">{visitorPasses.length}</span>
                </button>
                <button 
                  className={`filter-tab ${filterStatus === 'pending' ? 'active' : ''}`}
                  onClick={() => handleFilterChange('pending')}
                >
                  Pending <span className="filter-count">{visitorPasses.filter(p => p.status === 'pending').length}</span>
                </button>
                <button 
                  className={`filter-tab ${filterStatus === 'active' ? 'active' : ''}`}
                  onClick={() => handleFilterChange('active')}
                >
                  Active <span className="filter-count">{visitorPasses.filter(p => p.status === 'active').length}</span>
                </button>
                <button 
                  className={`filter-tab ${filterStatus === 'completed' ? 'active' : ''}`}
                  onClick={() => handleFilterChange('completed')}
                >
                  Completed <span className="filter-count">{visitorPasses.filter(p => p.status === 'completed').length}</span>
                </button>
              </div>
            </div>

            {fetchingPasses && visitorPasses.length === 0 ? (
              <div className="loading-passes">
                <div className="spinner-large"></div>
                <p>Loading passes...</p>
              </div>
            ) : (
              <div className="passes-list">
                {filteredPasses.length > 0 ? (
                  filteredPasses.map((pass) => (
                    <div key={pass.id} className="pass-card">
                      {/* Header with Pass Number and Status */}
                      <div className="pass-header">
                        <div className="pass-number-section">
                          <span className="pass-label">PASS</span>
                          <span className="pass-number">{pass.passNumber.replace('#', '')}</span>
                        </div>
                        <div className="pass-status">
                          <span 
                            className="status-badge"
                            style={{ backgroundColor: getStatusColor(pass.status) }}
                          >
                            {getStatusText(pass.status)}
                          </span>
                        </div>
                      </div>

                      {/* Visitor Information */}
                      <div className="visitor-info">
                        <div className="visitor-avatar">
                          {pass.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="visitor-details">
                          <h3 className="visitor-name">{pass.name}</h3>
                          <div className="visitor-meta">
                            <span className="visitor-id">ID: {pass.employee_id}</span>
                            <span className="visitor-dept">{pass.department}</span>
                          </div>
                        </div>
                      </div>

                      {/* Purpose/Reason */}
                      <div className="purpose-section">
                        <div className="purpose-header">
                          <span className="purpose-icon">📋</span>
                          <span className="purpose-label">PURPOSE</span>
                        </div>
                        <p className="purpose-text">{pass.reason}</p>
                      </div>

                      {/* Time Information */}
                      <div className="time-info">
                        <div className="time-item">
                          <span className="time-label">OUT</span>
                          <span className="time-value">{pass.outTime || '--:--'}</span>
                        </div>
                        <div className="time-item">
                          <span className="time-label">IN</span>
                          <span className="time-value">{pass.inTime || '--:--'}</span>
                        </div>
                        <div className="time-item">
                          <span className="time-label">DATE</span>
                          <span className="time-value">{formatDisplayDate(pass.date)}</span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="action-section">
                        <button 
                          className="action-btn scan-btn"
                          onClick={() => handleOpenCamera(pass.id, pass.status === 'pending' ? 'out' : 'in')}
                          disabled={pass.status === 'completed' || pass.status === 'expired'}
                        >
                          <span className="btn-icon">📷</span>
                          <span>Scan QR</span>
                        </button>
                        <button 
                          className="action-btn code-btn"
                          onClick={() => handleOpenOTPPopup(pass.id, pass.status === 'pending' ? 'out' : 'in')}
                          disabled={pass.status === 'completed' || pass.status === 'expired'}
                        >
                          <span className="btn-icon">🔐</span>
                          <span>Enter Code</span>
                        </button>
                      </div>

                      {/* Timer for Active Passes */}
                      {pass.status === 'active' && (
                        <div className="timer-section">
                          <div className="timer-display">
                            <span className="timer-label">Time Remaining</span>
                            <span className="timer-value">{formatTimeRemaining(pass.timeRemaining)}</span>
                          </div>
                          <div className="progress-bar">
                            <div 
                              className="progress-fill"
                              style={{ 
                                width: `${(pass.timeRemaining / pass.leaveDuration) * 100}%`,
                                backgroundColor: pass.timeRemaining < 10 ? '#ef4444' : '#10b981'
                              }}
                            ></div>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="empty-state">
                    <div className="empty-icon">📋</div>
                    <h3>No passes found</h3>
                    <p>There are no {filterStatus !== 'all' ? filterStatus : ''} passes to display.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default React.memo(Security);