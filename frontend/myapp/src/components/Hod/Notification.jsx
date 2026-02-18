import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import '../Hod/Notification.css';

const API_BASE_URL = 'http://127.0.0.1:8000';

// Popup Notification Component (unchanged)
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
      case 'warning': return '⚠️';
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
                   message.type === 'warning' ? 'Warning' : 'Info'}</strong>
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



// Rejection Popup Component (unchanged)
const RejectionPopup = ({ isOpen, onClose, onSubmit }) => {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setLoading(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    if (!reason.trim()) {
      return;
    }
    
    setLoading(true);
    await onSubmit(reason);
    setLoading(false);
    onClose();
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !loading) {
      handleSubmit();
    }
  };

  return (
    <div className="rejection-popup-overlay">
      <div className="rejection-popup">
        <div className="popup-header">
          <h3>Reject Request</h3>
          <button 
            className="close-btn"
            onClick={onClose}
            disabled={loading}
          >
            ×
          </button>
        </div>
        
        <div className="popup-content">
          <div className="form-group">
            <label htmlFor="rejection-reason">
              <span className="required">*</span> Reason for Rejection
            </label>
            <textarea
              id="rejection-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Please provide a clear reason for rejecting this request..."
              rows={4}
              className="rejection-textarea"
              autoFocus
              disabled={loading}
            />
            <div className="char-count">
              {reason.length}/500 characters
            </div>
          </div>
        </div>
        
        <div className="popup-actions">
          <button
            className="cancel-btn"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </button>
          <button
            className="submit-btn"
            onClick={handleSubmit}
            disabled={!reason.trim() || loading}
          >
            {loading ? (
              <>
                <span className="spinner small"></span>
                Submitting...
              </>
            ) : 'Submit Rejection'}
          </button>
        </div>
      </div>
    </div>
  );
};

const Notifications = () => {
  const [allRequests, setAllRequests] = useState([]);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [approvedRequests, setApprovedRequests] = useState([]);
  const [rejectedRequests, setRejectedRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState({
    name: "",
    role: "",
    email: "",
    empid: ""
  });
  const [approvedToday, setApprovedToday] = useState(0);
  const [rejectedCount, setRejectedCount] = useState(0);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [rejectionPopup, setRejectionPopup] = useState({
    isOpen: false,
    requestId: null,
    requestName: ''
  });
  const [viewType, setViewType] = useState('pending');
  
  const navigate = useNavigate();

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

      if (parsedUser.empid) {
        fetchAllRequests(parsedUser.empid);
        fetchApprovedToday(parsedUser.empid);
      }
    } else {
      navigate("/");
    }
  }, [navigate]);

  const showMessage = (type, text) => {
    setMessage({ type, text });
  };

  const closeMessage = () => {
    setMessage({ type: '', text: '' });
  };

  const fetchAllRequests = async (hodEmpid) => {
    if (!hodEmpid) {
      console.warn("fetchAllRequests called without hodEmpid");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      
      const response = await axios.get(`${API_BASE_URL}/hod-all-requests/`, {
        params: { hod_empid: hodEmpid }
      });
      
      if (response.data.success) {
        const requests = response.data.data || [];
        
        const formattedRequests = requests.map(req => ({
          id: req.id,
          employee_name: req.employee_name || 'Unknown Faculty',
          department: req.department || 'Unknown Department',
          visitor_name: req.employee_name,
          visitor_phone: req.mobile || 'Not specified',
          purpose: req.purpose || 'No purpose specified',
          visit_date: req.date || '',
          visit_time: req.out_time || '',
          in_time: req.in_time || '',
          created_at: req.created_at,
          vehicle_number: req.vehicle_number || '',
          additional_info: req.additional_info || '',
          status: req.status || 'pending_hod',
          submitted_by_name: req.submitted_by_name || 'Unknown',
          rejection_reason: req.rejection_reason || '',
          rejection_date: req.rejection_date || '',
          rejected_by: req.rejected_by || '',
          approved_date: req.approved_date || '',
          approved_by: req.approved_by || '',
          hod_approved: req.hod_approved || false,
          hod_approval_date: req.hod_approval_date || '',
          approved_by_hod: req.approved_by_hod || ''
        }));
        
        setAllRequests(formattedRequests);
        
        // Categorize requests
        // IMPORTANT: Treat pending_principal as approved_hod for HOD's view
       const pending = formattedRequests.filter(req => 
  req.status?.toLowerCase().includes('pending')
);

const approved = formattedRequests.filter(req => 
  req.status?.toLowerCase().includes('approved') ||
  req.status?.toLowerCase().includes('principal')
);

const rejected = formattedRequests.filter(req => 
  req.status?.toLowerCase().includes('reject')
);

        
        setPendingRequests(pending);
        setApprovedRequests(approved);
        setRejectedRequests(rejected);
        
        // Count for today
        const today = new Date().toISOString().split('T')[0];
        const approvedTodayCount = approved.filter(req => {
          // Check if approved today OR forwarded to principal today
          const approvalDate = req.approved_date || req.hod_approval_date;
          return approvalDate && approvalDate.startsWith(today);
        }).length;
        
        const rejectedTodayCount = rejected.filter(req => 
          req.rejection_date && req.rejection_date.startsWith(today)
        ).length;
        
        setApprovedToday(approvedTodayCount);
        setRejectedCount(rejectedTodayCount);
        
      } else {
        setAllRequests([]);
        setPendingRequests([]);
        setApprovedRequests([]);
        setRejectedRequests([]);
        setApprovedToday(0);
        setRejectedCount(0);
      }
      
    } catch (error) {
      console.error(
        "Error fetching requests:",
        error.response?.data || error.message
      );
      showMessage('error', 'Failed to load requests');
      setAllRequests([]);
      setPendingRequests([]);
      setApprovedRequests([]);
      setRejectedRequests([]);
      setApprovedToday(0);
      setRejectedCount(0);
    } finally {
      setLoading(false);
    }
  };

  const fetchApprovedToday = async (empid) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/get-approved-today/`, {
        params: { 
          empid: empid,
          date: new Date().toISOString().split('T')[0]
        }
      });
      
      if (response.data.success) {
        setApprovedToday(response.data.count || 0);
      }
    } catch (error) {
      console.error('Error fetching approved count:', error);
    }
  };

  // MODIFIED: This function now APPROVES the request and forwards to Principal
  const handleForwardToPrincipal = async (requestId) => {
    const request = pendingRequests.find(req => req.id === requestId);
    if (!request) return;
    
    
    
    try {
      showMessage('info', 'Approving and forwarding to Principal...');
      
      const response = await axios.post(`${API_BASE_URL}/hod-approve-request/`, {
        request_id: requestId,
        action: 'approve',
        hod_empid: user.empid,
        hod_name: user.name,
      }, {
        headers: {
          'Content-Type': 'application/json'
        }
      });
      
      if (response.data.success) {
        showMessage('success', response.data.message || 'Request approved and forwarded to Principal!');
        
        const today = new Date().toISOString().split('T')[0];
        
        // Update all requests - status changes to 'pending_principal'
        const updatedRequest = {
          ...allRequests.find(req => req.id === requestId),
          status: 'pending_principal',
          hod_approved: true,
          hod_approval_date: new Date().toISOString(),
          approved_by: user.name,
          approved_by_hod: user.name
        };
        
        setAllRequests(prev => prev.map(req => 
          req.id === requestId ? updatedRequest : req
        ));
        
        // Update categorized lists - remove from pending and add to approved
        setPendingRequests(prev => prev.filter(req => req.id !== requestId));
        setApprovedRequests(prev => [updatedRequest, ...prev]);
        
        // Update counts (since HOD approved it today)
        setApprovedToday(prev => prev + 1);
        
      } else {
        showMessage('error', response.data.message || 'Failed to approve request');
      }
    } catch (error) {
      console.error('Error approving request:', error);
      
      if (error.response) {
        const errorMsg = error.response.data?.message || error.response.statusText;
        showMessage('error', errorMsg);
      } else if (error.request) {
        showMessage('error', 'No response from server');
      } else {
        showMessage('error', 'Error: ' + error.message);
      }
    }
  };

  const openRejectionPopup = (requestId, requestName) => {
    setRejectionPopup({
      isOpen: true,
      requestId,
      requestName
    });
  };

  const closeRejectionPopup = () => {
    setRejectionPopup({
      isOpen: false,
      requestId: null,
      requestName: ''
    });
  };

  // MODIFIED: Updated to match backend API expectations
  const handleRejectSubmit = async (reason) => {
    const { requestId, requestName } = rejectionPopup;
    if (!requestId || !reason.trim()) return;

    try {
      showMessage('info', 'Submitting rejection...');
      
      const response = await axios.post(`${API_BASE_URL}/hod-approve-request/`, {
        request_id: requestId,
        action: 'reject',
        hod_empid: user.empid,
        reason: reason.trim()
      });
      
      if (response.data.success) {
        showMessage('success', `Request rejected successfully!`);
        
        const today = new Date().toISOString().split('T')[0];
        
        // Update all requests
        const updatedRequest = {
          ...allRequests.find(req => req.id === requestId),
          status: 'rejected',
          hod_rejection_reason: reason.trim(),
          rejection_date: new Date().toISOString(),
          rejected_by: user.name
        };
        
        setAllRequests(prev => prev.map(req => 
          req.id === requestId ? updatedRequest : req
        ));
        
        // Update categorized lists
        setPendingRequests(prev => prev.filter(req => req.id !== requestId));
        setRejectedRequests(prev => [updatedRequest, ...prev]);
        
        // Update counts
        if (updatedRequest.rejection_date.startsWith(today)) {
          setRejectedCount(prev => prev + 1);
        }
        
      } else {
        showMessage('error', 'Failed to reject request: ' + response.data.message);
      }
    } catch (error) {
      console.error('Error rejecting request:', error);
      showMessage('error', 'Failed to reject request');
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Not specified';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch (error) {
      return dateString;
    }
  };

  const formatDateTime = (dateString) => {
    if (!dateString) return '';
    try {
      const date = new Date(dateString);
      return date.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      return dateString;
    }
  };

  const getTimeAgo = (dateString) => {
    if (!dateString) return 'Recently';
    
    const date = new Date(dateString);
    const now = new Date();
    const diffInMinutes = Math.floor((now - date) / (1000 * 60));
    
    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;
    
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays === 1) return 'Yesterday';
    if (diffInDays < 7) return `${diffInDays}d ago`;
    
    return formatDate(dateString);
  };

  const getDisplayRequests = () => {
    switch (viewType) {
      case 'pending':
        return pendingRequests;
      case 'approved':
        return approvedRequests;
      case 'rejected':
        return rejectedRequests;
      default:
        return pendingRequests;
    }
  };

  const getSectionTitle = () => {
    switch (viewType) {
      case 'pending':
        return 'Pending Faculty Gate Pass Requests';
      case 'approved':
        return 'Approved Requests';
      case 'rejected':
        return 'Rejected Requests';
      default:
        return 'Faculty Gate Pass Requests';
    }
  };

  const getActiveTabClass = (tab) => {
    if (viewType === 'pending' && tab === 'pending') return 'active';
    if (viewType === 'approved' && tab === 'approved') return 'active';
    if (viewType === 'rejected' && tab === 'rejected') return 'active';
    return '';
  };

  return (
    <div className="notifications-page">
      <NotificationPopup message={message} onClose={closeMessage} />
      
      <RejectionPopup
        isOpen={rejectionPopup.isOpen}
        onClose={closeRejectionPopup}
        onSubmit={handleRejectSubmit}
      />
      
      <div className="dashboard-header">
        <div className="header-left">
          <button 
            className="back-button"
            onClick={() => navigate('/hod-dashboard')}
          >
            <span className="back-icon">←</span>
            Back to Dashboard
          </button>
          <div className="header-title-section">
            <h1 className="main-title">
              <span className="title-gradient">Faculty Requests</span>
            </h1>
            <p className="subtitle">Approve, reject, or forward gate pass requests from your department</p>
          </div>
        </div>
      </div>

      {/* Stats Overview - Clickable Cards */}
      <div className="stats-overview">
        <div 
          className={`stat-card pending ${pendingRequests.length > 0 ? 'has-pending' : ''} ${viewType === 'pending' ? 'active-card' : ''}`}
          onClick={() => setViewType('pending')}
          style={{ cursor: 'pointer' }}
        >
          <div className="stat-icon">📋</div>
          <div className="stat-content">
            <div className="stat-value">{pendingRequests.length}</div>
            <div className="stat-label">Pending Approvals</div>
          </div>
          <div className="stat-trend">
            {pendingRequests.length === 0 ? 'No pending requests' : 
             pendingRequests.length === 1 ? '1 request pending' : 
             `${pendingRequests.length} requests pending`}
          </div>
          {viewType === 'pending' && <div className="card-indicator">✓</div>}
        </div>

        <div 
          className={`stat-card approved ${viewType === 'approved' ? 'active-card' : ''}`}
          onClick={() => setViewType('approved')}
          style={{ cursor: 'pointer' }}
        >
          <div className="stat-icon">✅</div>
          <div className="stat-content">
           <div className="stat-value">{approvedRequests.length}</div>
            <div className="stat-label">Approved Today</div>
          </div>
          <div className="stat-trend">
            {approvedToday === 0 ? 'No approvals today' : 
             approvedToday === 1 ? '1 request approved' : 
             `${approvedToday} requests approved`}
          </div>
          {viewType === 'approved' && <div className="card-indicator">✓</div>}
        </div>

        <div 
          className={`stat-card rejected ${viewType === 'rejected' ? 'active-card' : ''}`}
          onClick={() => setViewType('rejected')}
          style={{ cursor: 'pointer' }}
        >
          <div className="stat-icon">❌</div>
          <div className="stat-content">
            <div className="stat-value">{rejectedRequests.length}</div>
            <div className="stat-label">Rejected Today</div>
          </div>
          <div className="stat-trend">
            {rejectedCount === 0 ? 'No rejections today' : 
             rejectedCount === 1 ? '1 request rejected' : 
             `${rejectedCount} requests rejected`}
          </div>
          {viewType === 'rejected' && <div className="card-indicator">✓</div>}
        </div>
      </div>

      <div className="main-content-area">
        <div className="content-header">
          <div className="section-title">
            <h2>{getSectionTitle()}</h2>
            <span className="badge count-badge">
              {getDisplayRequests().length}
            </span>
          </div>
          
          <div className="tab-navigation">
            <button 
              className={`tab-button ${getActiveTabClass('pending')}`}
              onClick={() => setViewType('pending')}
            >
              Pending ({pendingRequests.length})
            </button>
            <button 
              className={`tab-button ${getActiveTabClass('approved')}`}
              onClick={() => setViewType('approved')}
            >
             Approved ({approvedRequests.length})

            </button>
            <button 
              className={`tab-button ${getActiveTabClass('rejected')}`}
              onClick={() => setViewType('rejected')}
            >
             Rejected ({rejectedRequests.length})

            </button>
          </div>
          
          <button 
            className="refresh-button"
            onClick={() => {
              if (user.empid) {
                setLoading(true);
                fetchAllRequests(user.empid);
              }
            }}
            disabled={loading}
          >
            <span className="refresh-icon">🔄</span>
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="spinner-container">
              <div className="spinner"></div>
            </div>
            <p className="loading-text">
              Loading {viewType} requests...
            </p>
          </div>
        ) : getDisplayRequests().length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-content">
              <div className="empty-state-icon">
                <div className="icon-circle">
                  {viewType === 'pending' ? '📭' : viewType === 'approved' ? '✅' : '❌'}
                </div>
              </div>
              <h3 className="empty-state-title">
                {viewType === 'pending' ? 'No Pending Requests' : 
                 viewType === 'approved' ? 'No Approved Requests' : 
                 'No Rejected Requests'}
              </h3>
              <p className="empty-state-message">
                {viewType === 'pending' 
                  ? 'No faculty requests require your approval at the moment.'
                  : viewType === 'approved'
                  ? 'You haven\'t approved any requests.'
                  : 'You haven\'t rejected any requests.'}
              </p>
              <p className="empty-state-submessage">
                {viewType === 'pending'
                  ? 'When faculty in your department submit gate pass requests, they will appear here.'
                  : viewType === 'approved'
                  ? 'Requests you approve will appear here.'
                  : 'Requests you reject will appear here.'}
              </p>
              <button 
                className="empty-state-action"
                onClick={() => {
                  setLoading(true);
                  fetchAllRequests(user.empid);
                }}
              >
                Check Again
              </button>
            </div>
          </div>
        ) : (
          <div className="requests-container">
            {getDisplayRequests().map((request) => {
              const isPending = request.status === 'pending_hod' || request.status === 'pending';
              const isApproved = request.status === 'approved_hod' || request.status === 'approved' || request.status === 'pending_principal';
              const isRejected = request.status === 'rejected_hod' || request.status === 'rejected';
              const isForwardedToPrincipal = request.status === 'pending_principal'; // Special case for forwarded requests
              
              return (
                <div key={request.id} className={`request-card faculty-card ${
                  isPending ? 'pending-card' : 
                  isApproved ? 'approved-card' : 
                  'rejected-card'
                }`}>
                  <div className="card-header">
                    <div className="request-meta">
                      <div className="request-id">Request #{request.id}</div>
                      <div className="request-time">
                        <span className="time-icon">🕒</span>
                        {isApproved && (request.approved_date || request.hod_approval_date)
                          ? `Approved ${getTimeAgo(request.approved_date || request.hod_approval_date)}`
                          : isRejected && request.rejection_date 
                          ? `Rejected ${getTimeAgo(request.rejection_date)}`
                          : getTimeAgo(request.created_at)}
                      </div>
                    </div>
                    <div className="priority-badge" style={{ 
                      backgroundColor: isPending ? '#fef3c7' : 
                                       isApproved ? '#d1fae5' : '#fee2e2',
                      color: isPending ? '#d97706' : 
                             isApproved ? '#059669' : '#dc2626',
                      fontWeight: 'bold'
                    }}>
                      {isPending ? 'PENDING' : 
                       isForwardedToPrincipal ? 'FORWARDED TO PRINCIPAL' : // Special status for forwarded
                       isApproved ? 'APPROVED' : 'REJECTED'}
                    </div>
                  </div>

                  <div className="card-content">
                    <div className="requester-section">
                      <div className="requester-avatar faculty-avatar">
                        <span>👨‍🏫</span>
                      </div>
                      <div className="requester-info">
                        <h4 className="requester-name">{request.employee_name}</h4>
                        <div className="requester-details">
                          <span className="department faculty-dept">{request.department}</span>
                          <span className="separator">•</span>
                          <span className="submitted-date">
                            Submitted by: {request.submitted_by_name}
                          </span>
                          {isApproved && (request.approved_by || request.approved_by_hod) && (
                            <>
                              <span className="separator">•</span>
                              <span className="approved-by" style={{ color: '#059669' }}>
                                {isForwardedToPrincipal ? 'Forwarded by: ' : 'Approved by: '}
                                {request.approved_by || request.approved_by_hod || user.name}
                              </span>
                            </>
                          )}
                          {isRejected && request.rejected_by && (
                            <>
                              <span className="separator">•</span>
                              <span className="rejected-by" style={{ color: '#dc2626' }}>
                                Rejected by: {request.rejected_by || user.name}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="purpose-section">
                      <h5 className="section-title">
                        <span className="purpose-icon">🎯</span> Purpose
                      </h5>
                      <p className="purpose-text">{request.purpose}</p>
                    </div>

                    {isRejected && request.rejection_reason && (
                      <div className="rejection-section">
                        <h5 className="section-title rejection-title">
                          <span className="rejection-icon">❌</span> Rejection Reason
                        </h5>
                        <div className="rejection-reason-box">
                          <p className="rejection-reason">{request.rejection_reason}</p>
                          <div className="rejection-info">
                            <span className="rejected-by">Rejected by: {request.rejected_by || user.name}</span>
                            <span className="rejection-date">
                              {request.rejection_date 
                                ? formatDateTime(request.rejection_date)
                                : formatDateTime(new Date().toISOString())}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                    

                    <div className="visit-details">
                      <div className="detail-row">
                        <div className="detail-item">
                          <span className="detail-label">Visit Date</span>
                          <span className="detail-value">{formatDate(request.visit_date)}</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">Visit Time</span>
                          <span className="detail-value">{request.visit_time || 'Not specified'}</span>
                        </div>
                      </div>
                      
                      {request.vehicle_number && (
                        <div className="detail-row">
                          <div className="detail-item">
                            <span className="detail-label">Vehicle Number</span>
                            <span className="detail-value">{request.vehicle_number}</span>
                          </div>
                        </div>
                      )}
                      
                      {request.additional_info && (
                        <div className="detail-row">
                          <div className="detail-item">
                            <span className="detail-label">Additional Info</span>
                            <span className="detail-value">{request.additional_info}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {isPending && viewType === 'pending' && (
                      <div className="card-actions">
                        <button 
                          className="action-button forward-button"
                          onClick={() => handleForwardToPrincipal(request.id)}
                        >
                          <span className="button-icon">✅</span>
                          Accept Request
                        </button>
                        <button 
                          className="action-button reject-button"
                          onClick={() => openRejectionPopup(request.id, request.employee_name)}
                        >
                          <span className="button-icon">✗</span>
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Notifications;