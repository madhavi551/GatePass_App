'use client';
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import '../SuperAdmin/CreateUser2.css';

// Popup Notification Component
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

const CreateUser = () => {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('add');
  const [formData, setFormData] = useState({
    empid: '',
    name: '',
    department: '',
    mobile: '',
    email: '',
    otp: '',
    role: ''
  });
  
  const [verificationData, setVerificationData] = useState({
    otpSent: false,
    emailVerified: false,
    timer: 0,
    currentEmail: ''
  });
  
  const [searchEmpId, setSearchEmpId] = useState('');
  const [searchedUser, setSearchedUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // New state for view users section
  const [allUsers, setAllUsers] = useState([]);
  const [selectedDept, setSelectedDept] = useState('');
  const [viewLoading, setViewLoading] = useState(false);

  // New states for dropdowns
  const [departmentsDropdown, setDepartmentsDropdown] = useState([]);
  const [rolesDropdown, setRolesDropdown] = useState([]);
  const [loadingDepartments, setLoadingDepartments] = useState(false);
  const [loadingRoles, setLoadingRoles] = useState(false);

  // Base URL for API calls
  const API_BASE_URL = 'http://127.0.0.1:8000';

  // Timer for OTP (5 minutes = 300 seconds)
  useEffect(() => {
    let interval;
    if (verificationData.timer > 0) {
      interval = setInterval(() => {
        setVerificationData(prev => ({
          ...prev,
          timer: prev.timer - 1
        }));
      }, 1000);
    } else if (verificationData.timer === 0 && verificationData.otpSent) {
      setVerificationData(prev => ({
        ...prev,
        otpSent: false,
        currentEmail: ''
      }));
      showMessage('error', 'OTP expired. Please request a new one.');
    }
    return () => clearInterval(interval);
  }, [verificationData.timer]);

  // Function to show messages as popup
  const showMessage = (type, text) => {
    setMessage({ type, text });
  };

  // Close message popup
  const closeMessage = () => {
    setMessage({ type: '', text: '' });
  };

  // Fetch departments for dropdown
  const fetchDepartments = async () => {
    setLoadingDepartments(true);
    try {
      console.log('DEBUG: Fetching departments from:', `${API_BASE_URL}/get-departments/`);
      
      const response = await axios.get(`${API_BASE_URL}/get-departments/`, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 5000
      });

      console.log('DEBUG: Departments API response status:', response.status);
      console.log('DEBUG: Departments API response data:', response.data);

      if (response.data.success) {
        // Sort departments by full name
        const sortedDepts = response.data.departments.sort((a, b) => 
          a.full_name.localeCompare(b.full_name)
        );
        console.log('DEBUG: Sorted departments:', sortedDepts);
        setDepartmentsDropdown(sortedDepts);
        console.log(`Loaded ${sortedDepts.length} departments`);
      } else {
        console.error('Failed to load departments:', response.data.message);
        setDepartmentsDropdown([]);
      }
    } catch (error) {
      console.error('Error fetching departments:', error);
      console.error('Error details:', error.message);
      if (error.response) {
        console.error('Error response:', error.response.data);
        console.error('Error status:', error.response.status);
      }
      setDepartmentsDropdown([]);
    } finally {
      setLoadingDepartments(false);
    }
  };

  // Fetch roles for dropdown
  const fetchRoles = async () => {
    setLoadingRoles(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/get-roles/`, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 5000
      });

      console.log('Roles response:', response.data);

      if (response.data.success) {
        // Sort roles by name
        const sortedRoles = response.data.roles.sort((a, b) => 
          a.name.localeCompare(b.name)
        );
        setRolesDropdown(sortedRoles);
        console.log(`Loaded ${sortedRoles.length} roles`);
      } else {
        console.error('Failed to load roles:', response.data.message);
        setRolesDropdown([]);
      }
    } catch (error) {
      console.error('Error fetching roles:', error);
      setRolesDropdown([]);
    } finally {
      setLoadingRoles(false);
    }
  };

  // Load dropdown data on component mount
  
  useEffect(() => {
    fetchDepartments();
    fetchRoles();
  }, []);

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    // Special handling for mobile number - only digits, max 10
    if (name === 'mobile') {
      const numbersOnly = value.replace(/\D/g, '');
      if (numbersOnly.length <= 10) {
        setFormData(prev => ({
          ...prev,
          [name]: numbersOnly
        }));
      }
      return;
    }
    
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
    
    if (name === 'email' && value !== verificationData.currentEmail) {
      setVerificationData(prev => ({
        ...prev,
        otpSent: false,
        emailVerified: false,
        timer: 0,
        currentEmail: ''
      }));
    }
  };

  // Handle search input change - only accepts exactly 4 digits
  const handleSearchInputChange = (e) => {
    const value = e.target.value;
    
    // Only allow digits
    const numbersOnly = value.replace(/\D/g, '');
    
    // Limit to 4 digits
    if (numbersOnly.length <= 4) {
      setSearchEmpId(numbersOnly);
    }
  };

  // Navigate back to dashboard
  const handleBackToDashboard = () => {
    navigate('/superAdmin-dashboard');
  };

  // Verify email by sending OTP
  const handleVerifyEmail = async () => {
    const email = formData.email.trim();
    
    if (!email) {
      showMessage('error', 'Please enter email address');
      return;
    }

    // Allow any email that ends with @svrec.ac.in
    if (!email.endsWith('@svrec.ac.in')) {
      showMessage('error', 'Only @svrec.ac.in email addresses are allowed');
      return;
    }

    const emailRegex = /^[a-zA-Z0-9._%+-]+@svrec\.ac\.in$/;
    if (!emailRegex.test(email)) {
      showMessage('error', 'Invalid @svrec.ac.in email format');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API_BASE_URL}/send-email-otp/`, {
        email: email
      }, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 10000
      });

      console.log('Backend response:', response.data);

      if (response.data.success) {
        setVerificationData({
          otpSent: true,
          emailVerified: false,
          timer: 300,
          currentEmail: email
        });
        
        showMessage('success', response.data.message || 'OTP sent successfully!');
      } else {
        showMessage('error', response.data.message || 'Failed to send OTP');
      }
    } catch (error) {
      console.error('Error sending OTP:', error);
      
      let errorMessage = 'Failed to send OTP';
      if (error.code === 'ECONNABORTED') {
        errorMessage = 'Request timeout. Email service might be slow. Please try again.';
      } else if (error.message.includes('Network Error')) {
        errorMessage = 'Network error. Please check your connection.';
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      }
      
      showMessage('error', errorMessage);
      
      // Show more detailed error in console for debugging
      console.error('Full error object:', error);
      if (error.response) {
        console.error('Error response data:', error.response.data);
        console.error('Error response status:', error.response.status);
      }
    } finally {
      setLoading(false);
    }
  };

  // Verify OTP
  const handleVerifyOTP = async () => {
    const email = formData.email.trim();
    const otp = formData.otp.trim();
    
    if (!email) {
      showMessage('error', 'Email is required');
      return;
    }

    if (!otp) {
      showMessage('error', 'Please enter OTP');
      return;
    }

    const otpRegex = /^\d{6}$/;
    if (!otpRegex.test(otp)) {
      showMessage('error', 'OTP must be 6 digits');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API_BASE_URL}/verify-email-otp/`, {
        email: email,
        otp: otp
      }, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 5000
      });

      console.log('Verify OTP response:', response.data);

      if (response.data.success) {
        setVerificationData(prev => ({
          ...prev,
          emailVerified: true
        }));
        showMessage('success', 'Email verified successfully!');
      } else {
        showMessage('error', response.data.message || 'Invalid OTP');
      }
    } catch (error) {
      console.error('Error verifying OTP:', error);
      showMessage('error', 'Failed to verify OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Save new user
  const handleSaveUser = async () => {
    const requiredFields = ['empid', 'name', 'department', 'mobile', 'email', 'role'];
    const missingFields = requiredFields.filter(field => !formData[field]);
    
    if (missingFields.length > 0) {
      showMessage('error', 'Please fill all required fields');
      return;
    }

    const email = formData.email.trim();
    if (!email.endsWith('@svrec.ac.in')) {
      showMessage('error', 'Only @svrec.ac.in email addresses are allowed');
      return;
    }

    const emailRegex = /^[a-zA-Z0-9._%+-]+@svrec\.ac\.in$/;
    if (!emailRegex.test(email)) {
      showMessage('error', 'Invalid @svrec.ac.in email format');
      return;
    }

    if (email !== verificationData.currentEmail) {
      showMessage('error', 'Email has been changed. Please verify again.');
      return;
    }

    if (!verificationData.emailVerified) {
      showMessage('error', 'Please verify your email first');
      return;
    }

    const mobile = formData.mobile.replace(/\D/g, '');
    const mobileRegex = /^\d{10}$/;
    if (!mobileRegex.test(mobile)) {
      showMessage('error', 'Mobile number must be 10 digits');
      return;
    }

    setLoading(true);
    try {
      const userData = {
        empid: formData.empid.trim(),
        name: formData.name.trim(),
        department: formData.department.trim(),
        mobile: mobile,
        email: email,
        role: formData.role.trim()
      };

      console.log('Creating user with data:', userData);

      const response = await axios.post(`${API_BASE_URL}/create-user/`, userData, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 5000
      });

      console.log('Create user response:', response.data);

      if (response.data.success) {
        showMessage('success', 'User created successfully!');
        setFormData({
          empid: '',
          name: '',
          department: '',
          mobile: '',
          email: '',
          otp: '',
          role: ''
        });
        setVerificationData({
          otpSent: false,
          emailVerified: false,
          timer: 0,
          currentEmail: ''
        });
      } else {
        showMessage('error', response.data.message || 'Failed to create user');
      }
    } catch (error) {
      console.error('Error creating user:', error);
      showMessage('error', error.response?.data?.message || 'Failed to create user. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Search user for update/delete
  const handleSearchUser = async () => {
    const empid = searchEmpId.trim();
    
    if (!empid) {
      showMessage('error', 'Please enter Employee ID');
      return;
    }

    // Validate that it's exactly 4 digits
    const empidRegex = /^\d{4}$/;
    if (!empidRegex.test(empid)) {
      showMessage('error', 'Employee ID must be exactly 4 digits');
      return;
    }

    setLoading(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/search-user/${empid}/`, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 3000
      });

      console.log('Search response:', response.data);

      if (response.data.success) {
        const user = response.data.user;
        setSearchedUser(user);
        
        // Fill form with user data
        setFormData({
          empid: user.empid,
          name: user.empname || user.name,
          department: user.department,
          mobile: user.mobile || '',
          email: user.email,
          otp: '',
          role: user.role
        });
        
        showMessage('success', `User found: ${user.empname || user.name} (${user.empid})`);
      } else {
        showMessage('error', response.data.message || 'No user found with this ID');
        setSearchedUser(null);
      }
    } catch (error) {
      console.error('Error searching user:', error);
      
      let errorMessage = 'Failed to search user';
      if (error.response) {
        if (error.response.status === 404) {
          errorMessage = 'No user found with this ID';
        } else if (error.response.data?.message) {
          errorMessage = error.response.data.message;
        }
      } else if (error.message.includes('timeout')) {
        errorMessage = 'Request timeout. Please try again.';
      }
      
      showMessage('error', errorMessage);
      setSearchedUser(null);
    } finally {
      setLoading(false);
    }
  };

  // Update user
  const handleUpdateUser = async () => {
    if (!searchedUser) return;

    const email = formData.email.trim();
    const mobile = formData.mobile.replace(/\D/g, '');

    // If email changed, require verification
    if (email !== searchedUser.email && !verificationData.emailVerified) {
      showMessage('error', 'Please verify new email first');
      return;
    }

    const mobileRegex = /^\d{10}$/;
    if (!mobileRegex.test(mobile)) {
      showMessage('error', 'Mobile number must be 10 digits');
      return;
    }

    setLoading(true);
    try {
      const updateData = {
        empid: formData.empid.trim(),
        name: formData.name.trim(),
        department: formData.department.trim(),
        mobile: mobile,
        email: email,
        role: formData.role.trim()
      };

      const response = await axios.post(`${API_BASE_URL}/update-user/`, updateData, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 5000
      });

      if (response.data.success) {
        showMessage('success', 'User updated successfully!');
        setVerificationData({
          otpSent: false,
          emailVerified: false,
          timer: 0,
          currentEmail: ''
        });
      } else {
        showMessage('error', response.data.message || 'Failed to update user');
      }
    } catch (error) {
      console.error('Error updating user:', error);
      showMessage('error', 'Failed to update user');
    } finally {
      setLoading(false);
    }
  };

  // Delete user
  const handleDeleteUser = async () => {
    if (!searchedUser || !searchEmpId.trim()) {
      showMessage('error', 'No user selected for deletion');
      return;
    }

    if (!window.confirm(`Are you sure you want to delete user ${searchedUser.empname || searchedUser.name} (${searchedUser.empid})? This action cannot be undone.`)) {
      return;
    }

    setLoading(true);
    try {
      const response = await axios.post(`${API_BASE_URL}/delete-user/`, {
        empid: searchEmpId.trim()
      }, {
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 5000
      });

      if (response.data.success) {
        showMessage('success', 'User deleted successfully!');
        setSearchEmpId('');
        setSearchedUser(null);
        setFormData({
          empid: '',
          name: '',
          department: '',
          mobile: '',
          email: '',
          otp: '',
          role: ''
        });
      } else {
        showMessage('error', response.data.message || 'Failed to delete user');
      }
    } catch (error) {
      console.error('Error deleting user:', error);
      showMessage('error', 'Failed to delete user');
    } finally {
      setLoading(false);
    }
  };

  // Format timer display
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Load users by department
  const loadUsersByDepartment = async (department = 'all') => {
    console.log('=== LOAD USERS BY DEPARTMENT CALLED ===');
    console.log('Department parameter:', department);
    
    // Don't load if department is empty
    if (!department || department === '') {
      showMessage('error', 'Please select a department first');
      setAllUsers([]);
      return;
    }
    
    setViewLoading(true);
    try {
      let url;
      let params = {};
      
      // If department is 'all', use the all-users endpoint
      if (department === 'all') {
        url = `${API_BASE_URL}/all-users/`;
        console.log('Getting ALL users. URL:', url);
      } else {
        // For specific department
        url = `${API_BASE_URL}/get-user-by-department/`;
        params = { department: department };
        console.log('Getting users for department:', department, 'URL:', url);
      }
      
      const response = await axios.get(url, {
        params: params,
        headers: {
          'Content-Type': 'application/json'
        },
        timeout: 5000
      });

      console.log('API Response:', response.data);

      if (response.data.success) {
        const users = response.data.users || [];
        console.log(`Received ${users.length} users`);
        
        setAllUsers(users);
        
        showMessage('success', `Found ${users.length} users${department !== 'all' ? ` in ${department} department` : ' in all departments'}`);
      } else {
        showMessage('error', response.data.message || 'Failed to load users');
        setAllUsers([]);
      }
    } catch (error) {
      console.error('Error loading users:', error);
      console.error('Error details:', error.response);
      
      let errorMessage = 'Failed to load users';
      if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.status === 404) {
        errorMessage = `API endpoint not found (404). Please check if the endpoint exists.`;
        console.error('404 Error - URL attempted:', error.config?.url);
      } else if (error.code === 'ECONNABORTED') {
        errorMessage = 'Request timeout. Please try again.';
      } else if (error.message.includes('Network Error')) {
        errorMessage = 'Network error. Please check your connection.';
      }
      
      showMessage('error', errorMessage);
      setAllUsers([]);
    } finally {
      setViewLoading(false);
    }
  };

  return (
    <div className="create-user-page">
      {/* Notification Popup */}
      <NotificationPopup message={message} onClose={closeMessage} />
      
      <div className="create-user-container">
        <div className="create-user-header">
          <div className="header-top">
            <button 
              className="back-btn"
              onClick={handleBackToDashboard}
              title="Go back to Dashboard"
            >
              ← Back to Dashboard
            </button>
          </div>
          <h1>User Management</h1>
          
        </div>

        {/* Action Buttons */}
        <div className="action-buttons">
          <button
            className={`action-btn ${activeSection === 'add' ? 'active' : ''}`}
            onClick={() => {
              setActiveSection('add');
              setSearchedUser(null);
              setSearchEmpId('');
              setFormData({
                empid: '',
                name: '',
                department: '',
                mobile: '',
                email: '',
                otp: '',
                role: ''
              });
              setVerificationData({
                otpSent: false,
                emailVerified: false,
                timer: 0,
                currentEmail: ''
              });
              closeMessage();
            }}
          >
            <span className="btn-icon">➕</span>
            <span className="btn-text">Add User</span>
          </button>
          <button
            className={`action-btn ${activeSection === 'update' ? 'active' : ''}`}
            onClick={() => {
              setActiveSection('update');
              setSearchedUser(null);
              setSearchEmpId('');
              setFormData({
                empid: '',
                name: '',
                department: '',
                mobile: '',
                email: '',
                otp: '',
                role: ''
              });
              setVerificationData({
                otpSent: false,
                emailVerified: false,
                timer: 0,
                currentEmail: ''
              });
              closeMessage();
            }}
          >
            <span className="btn-icon">✏️</span>
            <span className="btn-text">Update User</span>
          </button>
          <button
            className={`action-btn ${activeSection === 'delete' ? 'active' : ''}`}
            onClick={() => {
              setActiveSection('delete');
              setSearchedUser(null);
              setSearchEmpId('');
              setFormData({
                empid: '',
                name: '',
                department: '',
                mobile: '',
                email: '',
                otp: '',
                role: ''
              });
              setVerificationData({
                otpSent: false,
                emailVerified: false,
                timer: 0,
                currentEmail: ''
              });
              closeMessage();
            }}
          >
            <span className="btn-icon">🗑️</span>
            <span className="btn-text">Delete User</span>
          </button>
          <button
            className={`action-btn ${activeSection === 'view' ? 'active' : ''}`}
            onClick={() => {
              setActiveSection('view');
              setSearchedUser(null);
              setSearchEmpId('');
              setSelectedDept('');
              setAllUsers([]);
              closeMessage();
            }}
          >
            <span className="btn-icon">👁️</span>
            <span className="btn-text">View Users</span>
          </button>
        </div>

        {/* ADD USER SECTION */}
        {activeSection === 'add' && (
          <div className="form-section">
            <h2>Add New User</h2>
            <div className="form-container">
              
              <div className="form-row">
                
                <div className="form-group">
                  <label htmlFor="empid">Employee ID </label>
                  <input
                    type="text"
                    id="empid"
                    name="empid"
                    value={formData.empid}
                    onChange={handleInputChange}
                    placeholder="Enter employee ID"
                    required
                    className="form-input"
                  />
                </div>
                
                <div className="form-group">
                  <label htmlFor="name">Employee Name </label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    placeholder="Enter full name"
                    required
                    className="form-input"
                  />
                </div>
              </div>

              <div className="form-row">
                {/* Department Dropdown */}
                <div className="form-group">
                  <label htmlFor="department">Department </label>
                  <div className="department-dropdown-container">
                    <select
                      id="department"
                      name="department"
                      value={formData.department}
                      onChange={handleInputChange}
                      required
                      className="form-input department-select"
                      disabled={loadingDepartments}
                    >
                      <option value="">Select Department</option>
                      {departmentsDropdown.map((dept) => (
                        <option key={dept.dept_id} value={dept.short_name}>
                          {dept.full_name} ({dept.short_name})
                        </option>
                      ))}
                    </select>
                    {loadingDepartments && (
                      <div className="dropdown-loading">
                        <span className="small-spinner"></span> Loading departments...
                      </div>
                    )}
                    {!loadingDepartments && departmentsDropdown.length === 0 && (
                      <div className="dropdown-empty">
                        No departments found. Please add departments first.
                      </div>
                    )}
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="mobile">Mobile Number </label>
                  <input
                    type="tel"
                    id="mobile"
                    name="mobile"
                    value={formData.mobile}
                    onChange={handleInputChange}
                    placeholder="Enter 10-digit mobile number"
                    pattern="[0-9]{10}"
                    maxLength="10"
                    required
                    className="form-input"
                  />
                  <div className="input-hint">Only numbers allowed (max 10 digits)</div>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group email-group">
                  <label htmlFor="email">Email Address </label>
                  <div className="email-input-container">
                    <input
                      type="email"
                      id="email"
                      name="email"
                      value={formData.email}
                      onChange={handleInputChange}
                      placeholder="Enter @svrec.ac.in email"
                      required
                      className="form-input"
                      disabled={verificationData.emailVerified}
                    />
                    <button
                      type="button"
                      className="verify-email-btn"
                      onClick={handleVerifyEmail}
                      disabled={!formData.email || verificationData.emailVerified || loading || verificationData.otpSent}
                    >
                      {verificationData.otpSent ? 'Resend OTP' : 'Verify Email'}
                      {verificationData.timer > 0 && ` (${formatTime(verificationData.timer)})`}
                    </button>
                  </div>
                  <div className="email-note">
                    Only @svrec.ac.in email addresses are allowed
                    {verificationData.currentEmail && verificationData.otpSent && (
                      <span style={{color: '#2ecc71', marginLeft: '10px'}}>
                        ✓ Verifying: {verificationData.currentEmail}
                      </span>
                    )}
                  </div>
                </div>

                <div className="form-group otp-group">
                  <label htmlFor="otp">OTP {verificationData.otpSent && '*'}</label>
                  <div className="otp-input-container">
                    <input
                      type="text"
                      id="otp"
                      name="otp"
                      value={formData.otp}
                      onChange={handleInputChange}
                      placeholder="Enter 6-digit OTP"
                      className="form-input"
                      disabled={!verificationData.otpSent || verificationData.emailVerified}
                      required={verificationData.otpSent}
                      maxLength="6"
                    />
                    <button
                      type="button"
                      className="verify-otp-btn"
                      onClick={handleVerifyOTP}
                      disabled={!formData.otp || verificationData.emailVerified || loading}
                    >
                      Verify OTP
                    </button>
                  </div>
                  {verificationData.emailVerified && (
                    <span className="verified-badge">
                      ✅ Email Verified: {verificationData.currentEmail}
                    </span>
                  )}
                </div>
              </div>

              <div className="form-row">
                {/* Role Dropdown */}
                <div className="form-group">
                  <label htmlFor="role">Role </label>
                  <div className="role-dropdown-container">
                    <select
                      id="role"
                      name="role"
                      value={formData.role}
                      onChange={handleInputChange}
                      className="form-input role-select"
                      required
                      disabled={loadingRoles}
                    >
                      <option value="">Select Role</option>
                      {rolesDropdown.map((role) => (
                        <option key={role.id} value={role.name}>
                          {role.name}
                        </option>
                      ))}
                    </select>
                    {loadingRoles && (
                      <div className="dropdown-loading">
                        <span className="small-spinner"></span> Loading roles...
                      </div>
                    )}
                    {!loadingRoles && rolesDropdown.length === 0 && (
                      <div className="dropdown-empty">
                        No roles found. Please add roles first.
                      </div>
                    )}
                  </div>
                </div>
                <div className="form-group"></div>
              </div>

              <div className="form-actions">
                <button
                  className="save-btn"
                  onClick={handleSaveUser}
                  disabled={!verificationData.emailVerified || loading}
                >
                  {loading ? (
                    <>
                      <span className="spinner"></span>
                      Saving...
                    </>
                  ) : 'Save User'}
                </button>
                
              </div>
            </div>
          </div>
        )}

        {/* UPDATE USER SECTION */}
        {activeSection === 'update' && (
          <div className="form-section">
            <h2>Update User Details</h2>
            
            {/* Search Bar */}
            <div className="search-container">
              <div className="search-box">
                <input
                  type="text"
                  value={searchEmpId}
                  onChange={handleSearchInputChange}
                  placeholder="Enter 4-digit Employee ID"
                  className="search-input"
                  maxLength="4"
                  pattern="\d{4}"
                  title="Employee ID must be exactly 4 digits"
                />
                
                <button 
                  className="search-btn"
                  onClick={handleSearchUser}
                  disabled={loading || !searchEmpId.trim() || searchEmpId.length !== 4}
                >
                  {loading ? (
                    <>
                      <span className="spinner small"></span>
                      Searching...
                    </>
                  ) : '🔍 Search User'}
                </button>

              </div>
            </div>

            {/* Show search results ONLY after clicking search */}
            {!loading && searchEmpId && !searchedUser && (
              <div className="search-status">
                <p>Enter 4-digit Employee ID and click "Search User" to find user details</p>
                {searchEmpId.length > 0 && searchEmpId.length < 4 && (
                  <p className="warning-message">
                    ⚠️ Employee ID must be exactly 4 digits. Currently {searchEmpId.length} digits.
                  </p>
                )}
              </div>
            )}

            {/* Update Form - Only show if user is found */}
            {searchedUser && (
              <div className="form-container">
                <div className="user-info-header">
                  <h3>
                    <span className="editing-label">Editing:</span> 
                    <span className="user-name">{searchedUser.empname || searchedUser.name}</span>
                  </h3>
                  <div className="header-details">
                    <span className="emp-id">ID: {searchedUser.empid}</span>
                    <span className="department-badge">{searchedUser.department}</span>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="update-name">Employee Name *</label>
                    <input
                      type="text"
                      id="update-name"
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      required
                      className="form-input"
                    />
                  </div>
                  
                  {/* Department Dropdown for Update */}
                  <div className="form-group">
                    <label htmlFor="update-dept">Department *</label>
                    <div className="department-dropdown-container">
                      <select
                        id="update-dept"
                        name="department"
                        value={formData.department}
                        onChange={handleInputChange}
                        required
                        className="form-input department-select"
                        disabled={loadingDepartments}
                      >
                        <option value="">Select Department</option>
                        {departmentsDropdown.map((dept) => (
                          <option key={dept.dept_id} value={dept.short_name}>
                            {dept.full_name} ({dept.short_name})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label htmlFor="update-mobile">Mobile Number *</label>
                    <input
                      type="tel"
                      id="update-mobile"
                      name="mobile"
                      value={formData.mobile}
                      onChange={handleInputChange}
                      placeholder="10-digit mobile number"
                      maxLength="10"
                      required
                      className="form-input"
                    />
                    <div className="input-hint">Only numbers allowed (max 10 digits)</div>
                  </div>
                  
                  <div className="form-group email-group">
                    <label htmlFor="update-email">Email Address *</label>
                    <div className="email-input-container">
                      <input
                        type="email"
                        id="update-email"
                        name="email"
                        value={formData.email}
                        onChange={(e) => {
                          handleInputChange(e);
                          // If email changes, require verification
                          if (e.target.value !== searchedUser.email) {
                            setVerificationData(prev => ({
                              ...prev,
                              otpSent: false,
                              emailVerified: false,
                              timer: 0
                            }));
                          }
                        }}
                        required
                        className="form-input"
                      />
                      {formData.email !== searchedUser.email && (
                        <button
                          type="button"
                          className="verify-email-btn"
                          onClick={handleVerifyEmail}
                          disabled={!formData.email || verificationData.emailVerified || loading || verificationData.otpSent}
                        >
                          {verificationData.otpSent ? 'Resend OTP' : 'Verify Email'}
                        </button>
                      )}
                    </div>
                    {formData.email !== searchedUser.email && (
                      <div className="email-change-notice">
                        <small>⚠️ Email changed. Verification required.</small>
                      </div>
                    )}
                  </div>
                </div>

                {/* OTP Field - Only show if email changed */}
                {formData.email !== searchedUser.email && verificationData.otpSent && (
                  <div className="form-row">
                    <div className="form-group otp-group">
                      <label htmlFor="update-otp">OTP Verification *</label>
                      <div className="otp-input-container">
                        <input
                          type="text"
                          id="update-otp"
                          name="otp"
                          value={formData.otp}
                          onChange={handleInputChange}
                          placeholder="Enter 6-digit OTP"
                          maxLength="6"
                          className="form-input"
                        />
                        <button
                          type="button"
                          className="verify-otp-btn"
                          onClick={handleVerifyOTP}
                          disabled={!formData.otp || verificationData.emailVerified || loading}
                        >
                          Verify OTP
                        </button>
                      </div>
                      {verificationData.emailVerified && (
                        <span className="verified-badge">✅ Email Verified</span>
                      )}
                    </div>
                  </div>
                )}

                <div className="form-row">
                  {/* Role Dropdown for Update */}
                  <div className="form-group">
                    <label htmlFor="update-role">Role *</label>
                    <div className="role-dropdown-container">
                      <select
                        id="update-role"
                        name="role"
                        value={formData.role}
                        onChange={handleInputChange}
                        className="form-input role-select"
                        required
                        disabled={loadingRoles}
                      >
                        <option value="">Select Role</option>
                        {rolesDropdown.map((role) => (
                          <option key={role.id} value={role.name}>
                            {role.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="form-actions">
                  <button
                    className="update-btn"
                    onClick={handleUpdateUser}
                    disabled={
                      loading || 
                      (formData.email !== searchedUser.email && !verificationData.emailVerified)
                    }
                  >
                    {loading ? (
                      <>
                        <span className="spinner"></span>
                        Updating...
                      </>
                    ) : 'Update User'}
                  </button>
                  
                  <button
                    type="button"
                    className="cancel-btn"
                    onClick={() => {
                      setSearchedUser(null);
                      setSearchEmpId('');
                      setVerificationData({
                        otpSent: false,
                        emailVerified: false,
                        timer: 0,
                        currentEmail: ''
                      });
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* DELETE USER SECTION */}
        {activeSection === 'delete' && (
          <div className="form-section">
            <h2>Delete User</h2>
            
            {/* Search Bar */}
            <div className="search-container">
              <div className="search-box">
                <input
                  type="text"
                  value={searchEmpId}
                  onChange={handleSearchInputChange}
                  placeholder="Enter 4-digit Employee ID"
                  className="search-input"
                  maxLength="4"
                  pattern="\d{4}"
                  title="Employee ID must be exactly 4 digits"
                />
                
                <button 
                  className="search-btn"
                  onClick={handleSearchUser}
                  disabled={loading || !searchEmpId.trim() || searchEmpId.length !== 4}
                >
                  {loading ? (
                    <>
                      <span className="spinner small"></span>
                      Searching...
                    </>
                  ) : '🔍 Search User'}
                </button>
              </div>
            </div>

            {/* Show search results ONLY after clicking search */}
            {!loading && searchEmpId && !searchedUser && (
              <div className="search-status">
                <p>Enter 4-digit Employee ID and click "Search User" to find user for deletion</p>
                {searchEmpId.length > 0 && searchEmpId.length < 4 && (
                  <p className="warning-message">
                    ⚠️ Employee ID must be exactly 4 digits. Currently {searchEmpId.length} digits.
                  </p>
                )}
              </div>
            )}

            {/* Show user details if found */}
            {searchedUser && (
              <div className="delete-user-container">
                <div className="user-details-card">
                  <div className="user-details-header">
                    <h3 style={{ fontSize: '20px' }}>User Found</h3>
                    <span className="delete-warning" style={{ fontSize: '14px' }}>⚠️ This action cannot be undone</span>
                  </div>
                  
                  <div className="user-details-content" style={{ fontSize: '14px' }}>
                    <div className="detail-row">
                      <span className="detail-label">Employee ID:</span>
                      <span className="detail-value">{searchedUser.empid}</span>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">Name:</span>
                      <span className="detail-value">{searchedUser.empname || searchedUser.name}</span>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">Department:</span>
                      <span className="detail-value">{searchedUser.department}</span>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">Email:</span>
                      <span className="detail-value">{searchedUser.email}</span>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">Mobile:</span>
                      <span className="detail-value">{searchedUser.mobile || 'N/A'}</span>
                    </div>
                    <div className="detail-row">
                      <span className="detail-label">Role:</span>
                      <span className="detail-value role-badge">{searchedUser.role}</span>
                    </div>
                  </div>
                  
                  <div className="delete-actions" style={{ display: 'flex', justifyContent: 'center', gap: '15px', marginTop: '30px' }}>
                    <button
                      className="delete-confirm-btn"
                      onClick={handleDeleteUser}
                      disabled={loading}
                    >
                      {loading ? (
                        <>
                          <span className="spinner"></span>
                          Deleting...
                        </>
                      ) : '🗑️ Delete User'}
                    </button>
                    
                    <button
                      type="button"
                      className="cancel-btn"
                      onClick={() => {
                        setSearchedUser(null);
                        setSearchEmpId('');
                      }}
                      style={{ margin: '0 auto' }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* VIEW USERS SECTION */}
        {activeSection === 'view' && (
          <div className="form-section">
            <h2>View Users by Department</h2>
            
            {/* Department Selection */}
            <div className="search-container">
              <div className="search-box">
                <div className="department-search-dropdown">
                  <select
                    value={selectedDept}
                    onChange={(e) => {
                      console.log('Department selected:', e.target.value);
                      setSelectedDept(e.target.value);
                      // Clear users when department changes
                      if (allUsers.length > 0) {
                        setAllUsers([]);
                      }
                    }}
                    className="search-input"
                    disabled={viewLoading || loadingDepartments}
                    style={{ width: '300px', marginRight: '10px' }}
                  >
                    <option value="">-- Select Department --</option>
                    <option value="all">All Departments</option>
                    {departmentsDropdown.map((dept) => (
                      <option key={dept.dept_id} value={dept.short_name}>
                        {dept.full_name} ({dept.short_name})
                      </option>
                    ))}
                  </select>
                  {loadingDepartments && (
                    <div className="dropdown-loading" style={{ marginLeft: '10px' }}>
                      <span className="small-spinner"></span> Loading...
                    </div>
                  )}
                </div>
                
                <button 
                  className="search-btn"
                  onClick={() => {
                    console.log('Search button clicked. Selected department:', selectedDept);
                    if (!selectedDept || selectedDept === '') {
                      showMessage('error', 'Please select a department first');
                      return;
                    }
                    loadUsersByDepartment(selectedDept);
                  }}
                  disabled={viewLoading || !selectedDept || selectedDept === ''}
                  style={{ marginLeft: '10px' }}
                >
                  {viewLoading ? (
                    <>
                      <span className="spinner small"></span>
                      Searching...
                    </>
                  ) : '🔍 Search Users'}
                </button>
              </div>
            </div>

            {/* Users Table - Show when we have users */}
            {!viewLoading && allUsers.length > 0 && (
              <div className="users-table-container">
                <div className="table-header">
                  <span className="total-users">
                    {selectedDept === 'all' 
                      ? `All Users (${allUsers.length})` 
                      : `${selectedDept} Department - ${allUsers.length} users`}
                  </span>
                  
                  <button
                    className="refresh-btn small"
                    onClick={() => loadUsersByDepartment(selectedDept)}
                    disabled={viewLoading}
                  >
                    {viewLoading ? (
                      <>
                        <span className="spinner small"></span>
                        Refreshing...
                      </>
                    ) : '🔄 Refresh'}
                  </button>
                </div>
                
                <div className="users-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Emp ID</th>
                        <th>Name</th>
                        <th>Department</th>
                        <th>Email</th>
                        <th>Mobile</th>
                        <th>Role</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allUsers.map((user, index) => (
                        <tr key={index} className={index % 2 === 0 ? 'even-row' : 'odd-row'}>
                          <td className="emp-id-cell">{user.empid}</td>
                          <td className="name-cell">{user.empname || user.name}</td>
                          <td className="dept-cell">
                            <span className="dept-badge">{user.department}</span>
                          </td>
                          <td className="email-cell">{user.email}</td>
                          <td className="mobile-cell">{user.mobile || 'N/A'}</td>
                          <td className="role-cell">
                            <span className={`role-tag ${user.role}`}>
                              {user.role}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Show message when no users found */}
            {!viewLoading && selectedDept && selectedDept !== '' && allUsers.length === 0 && (
              <div className="no-users">
                <p>
                  {selectedDept === 'all' 
                    ? 'No users found in the system.' 
                    : `No users found in ${selectedDept} department.`}
                </p>
                <p style={{ fontSize: '14px', color: '#666', marginTop: '10px' }}>
                  Make sure you have users in the database.
                </p>
              </div>
            )}

            {/* Show loading indicator */}
            {viewLoading && (
              <div className="loading-view">
                <div className="loading-spinner"></div>
                <p>Loading users...</p>
              </div>
            )}

            {/* Show instruction when no department selected */}
            {!viewLoading && !selectedDept && allUsers.length === 0 && (
              <div className="search-status">
                <div className="instruction-box">
                  <h3>How to View Users</h3>
                  <p style={{ fontSize: '14px', color: '#666', marginTop: '10px' }}>
                    <strong>Note:</strong> Users will only appear after you click "Search Users"
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default CreateUser;