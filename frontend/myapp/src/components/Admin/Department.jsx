'use client';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './department.css';
import axios from 'axios';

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

const Department = () => {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('add');
  const [formData, setFormData] = useState({
    dept_id: '',
    full_name: '',
    short_name: ''
  });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // New state for real-time duplicate check
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [deptIdExists, setDeptIdExists] = useState(false);
  const [deptIdCheckTimeout, setDeptIdCheckTimeout] = useState(null);
  
  // State for update/delete
  const [departments, setDepartments] = useState([]);
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [selectedDept, setSelectedDept] = useState(null);
  const [loading, setLoading] = useState(false);
  
  // Popup message state
  const [message, setMessage] = useState({ type: '', text: '' });

  const API_BASE_URL = 'http://localhost:8000';

  // Function to show messages as popup
  const showMessage = (type, text) => {
    setMessage({ type, text });
  };

  // Close message popup
  const closeMessage = () => {
    setMessage({ type: '', text: '' });
  };

  // Fetch all departments for dropdowns and view
  const fetchDepartments = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/get-departments/`);
      if (response.data.success) {
        setDepartments(response.data.departments);
      } else {
        showMessage('error', response.data.message || 'Failed to load departments');
      }
    } catch (error) {
      console.error('Error fetching departments:', error);
      showMessage('error', 'Failed to load departments. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // NEW FUNCTION: Check if department ID exists in database
  const checkDepartmentIdExists = async (deptId) => {
    if (!deptId || deptId.length !== 2) {
      setDeptIdExists(false);
      return;
    }

    setCheckingDuplicate(true);
    try {
      const response = await axios.get(`${API_BASE_URL}/check-department-id/`, {
        params: { dept_id: deptId }
      });
      
      if (response.data.exists) {
        setDeptIdExists(true);
        setErrors(prev => ({
          ...prev,
          dept_id: 'Department ID already exists'
        }));
      } else {
        setDeptIdExists(false);
        setErrors(prev => {
          const newErrors = { ...prev };
          if (newErrors.dept_id === 'Department ID already exists') {
            delete newErrors.dept_id;
          }
          return newErrors;
        });
      }
    } catch (error) {
      console.error('Error checking department ID:', error);
    } finally {
      setCheckingDuplicate(false);
    }
  };

  // Load departments when component mounts or when view section is active
  useEffect(() => {
    if (activeSection === 'view' || activeSection === 'update' || activeSection === 'delete') {
      fetchDepartments();
    }
  }, [activeSection]);

  // Handle input changes for add/update form
  const handleChange = (e) => {
    const { name, value } = e.target;
    
    if (name === 'dept_id') {
      // Only allow digits, max 2 characters
      const digitsOnly = value.replace(/\D/g, '').slice(0, 2);
      setFormData({
        ...formData,
        [name]: digitsOnly
      });
      
      // Clear previous timeout
      if (deptIdCheckTimeout) {
        clearTimeout(deptIdCheckTimeout);
      }
      
      // Check if the ID already exists (debounced)
      if (digitsOnly.length === 2) {
        const timeout = setTimeout(() => {
          checkDepartmentIdExists(digitsOnly);
        }, 500); // Wait 500ms after user stops typing
        setDeptIdCheckTimeout(timeout);
      } else {
        setDeptIdExists(false);
        setErrors(prev => {
          const newErrors = { ...prev };
          if (newErrors.dept_id === 'Department ID already exists') {
            delete newErrors.dept_id;
          }
          return newErrors;
        });
      }
    } else if (name === 'full_name') {
      // Only allow letters and spaces
      const lettersOnly = value.replace(/[^A-Za-z\s(),-]/g, '');
      setFormData({
        ...formData,
        [name]: lettersOnly
      });
    } else if (name === 'short_name') {
      // Only allow letters, convert to uppercase, max 3 characters
      const uppercaseLetters = value.replace(/[^A-Za-z]/g, '').toUpperCase().slice(0, 3);
      setFormData({
        ...formData,
        [name]: uppercaseLetters
      });
    }

    // Clear error for this field
    if (errors[name] && name !== 'dept_id') {
      setErrors({
        ...errors,
        [name]: ''
      });
    }
  };

  // Validate form
  const validateForm = () => {
    const newErrors = {};

    // Department ID: Only 2 digits
    if (!formData.dept_id.trim()) {
      newErrors.dept_id = 'Department ID is required';
    } else if (!/^\d{2}$/.test(formData.dept_id)) {
      newErrors.dept_id = 'Department ID must be exactly 2 digits';
    } else if (deptIdExists && activeSection === 'add') {
      newErrors.dept_id = 'Department ID already exists';
    }

    // Department Full Name: Only alphabets and spaces
    if (!formData.full_name.trim()) {
      newErrors.full_name = 'Department full name is required';
    } else if (!/^[A-Za-z\s(),-]+$/.test(formData.full_name)) {
      newErrors.full_name = 'Department name should contain only letters, spaces, (, ), and -';
    } else if (formData.full_name.trim().length < 5) {
      newErrors.full_name = 'Department name must be at least 5 characters long';
    }

    // Department Short Name: Exactly 3 capital letters only
    if (!formData.short_name.trim()) {
      newErrors.short_name = 'Department short name is required';
    } else if (!/^[A-Z]{3}$/.test(formData.short_name)) {
      newErrors.short_name = 'Short name must be exactly 3 capital letters (A-Z only)';
    }

    return newErrors;
  };

  // Handle add department
  const handleAddDepartment = async (e) => {
    e.preventDefault();
    
    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      showMessage('error', 'Please fix the form errors');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await axios.post(`${API_BASE_URL}/add-department/`, {
        dept_id: formData.dept_id,
        full_name: formData.full_name,
        short_name: formData.short_name
      });

      if (response.data.success) {
        showMessage('success', 'Department added successfully!');
        // Reset form
        setFormData({
          dept_id: '',
          full_name: '',
          short_name: ''
        });
        setErrors({});
        setDeptIdExists(false);
        // Refresh departments list
        fetchDepartments();
      } else {
        showMessage('error', response.data.message || 'Failed to add department');
      }
    } catch (error) {
      console.error('Error adding department:', error);
      showMessage('error', error.response?.data?.message || 'Failed to save department.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle department selection for update/delete
  const handleDeptSelection = (deptId) => {
    setSelectedDeptId(deptId);
    const dept = departments.find(d => d.dept_id === deptId);
    setSelectedDept(dept);
    
    if (activeSection === 'update' && dept) {
      setFormData({
        dept_id: dept.dept_id,
        full_name: dept.full_name,
        short_name: dept.short_name
      });
    }
  };

  // Handle update department
  const handleUpdateDepartment = async (e) => {
    e.preventDefault();
    
    if (!selectedDept) {
      showMessage('error', 'Please select a department to update');
      return;
    }

    const validationErrors = validateForm();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      showMessage('error', 'Please fix the form errors');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await axios.post(`${API_BASE_URL}/update-department/`, {
        dept_id: formData.dept_id,
        full_name: formData.full_name,
        short_name: formData.short_name
      });

      if (response.data.success) {
        showMessage('success', 'Department updated successfully!');
        // Reset form and selection
        setFormData({
          dept_id: '',
          full_name: '',
          short_name: ''
        });
        setSelectedDeptId('');
        setSelectedDept(null);
        setErrors({});
        // Refresh departments list
        fetchDepartments();
      } else {
        showMessage('error', response.data.message || 'Failed to update department');
      }
    } catch (error) {
      console.error('Error updating department:', error);
      showMessage('error', error.response?.data?.message || 'Failed to update department.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle delete department
  const handleDeleteDepartment = async () => {
    if (!selectedDeptId) {
      showMessage('error', 'Please select a department to delete');
      return;
    }

    if (!window.confirm(`Are you sure you want to delete ${selectedDept?.full_name} (${selectedDept?.short_name})? This action cannot be undone.`)) {
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(`${API_BASE_URL}/delete-department/`, {
        dept_id: selectedDeptId
      });

      if (response.data.success) {
        showMessage('success', 'Department deleted successfully!');
        // Reset selection
        setSelectedDeptId('');
        setSelectedDept(null);
        // Refresh departments list
        fetchDepartments();
      } else {
        showMessage('error', response.data.message || 'Failed to delete department');
      }
    } catch (error) {
      console.error('Error deleting department:', error);
      showMessage('error', error.response?.data?.message || 'Failed to delete department.');
    } finally {
      setLoading(false);
    }
  };

  // Clear form
  const clearForm = () => {
    setFormData({
      dept_id: '',
      full_name: '',
      short_name: ''
    });
    setErrors({});
    setDeptIdExists(false);
    setSelectedDeptId('');
    setSelectedDept(null);
    if (deptIdCheckTimeout) {
      clearTimeout(deptIdCheckTimeout);
    }
  };

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (deptIdCheckTimeout) {
        clearTimeout(deptIdCheckTimeout);
      }
    };
  }, [deptIdCheckTimeout]);

  // Go back to dashboard
  const handleBackToDashboard = () => {
    navigate('/admin-dashboard');
  };

  // Render department form (used for both add and update)
  const renderDepartmentForm = (isUpdate = false) => (
    <form onSubmit={isUpdate ? handleUpdateDepartment : handleAddDepartment} className="department-form">
      <div className="form-group">
        <label>
          Department ID *
          <div className="input-wrapper">
            <input
              type="text"
              name="dept_id"
              value={formData.dept_id}
              onChange={handleChange}
              placeholder="Enter 2-digit ID (e.g., 01, 02, 10)"
              className={`${errors.dept_id ? 'error' : ''} ${deptIdExists && activeSection === 'add' ? 'duplicate-error' : ''}`}
              maxLength="2"
              disabled={isUpdate}
            />
            {checkingDuplicate && <span className="checking-spinner">🔍 Checking...</span>}
          </div>
          {errors.dept_id && <span className="error-message">{errors.dept_id}</span>}
          {!errors.dept_id && formData.dept_id.length === 2 && !deptIdExists && activeSection === 'add' && (
            <span className="success-message">✓ Department ID available</span>
          )}
        </label>
      </div>

      <div className="form-group">
        <label>
          Department Full Name *
          <input
            type="text"
            name="full_name"
            value={formData.full_name}
            onChange={handleChange}
            placeholder="Enter department name (minimum 5 characters)"
            className={errors.full_name ? 'error' : ''}
          />
          {errors.full_name && <span className="error-message">{errors.full_name}</span>}
          <div className="input-hint">Minimum 5 characters. Allowed: Letters A-Z, spaces, (, ), -</div>
        </label>
      </div>

      <div className="form-group">
        <label>
          Department Short Name *
          <input
            type="text"
            name="short_name"
            value={formData.short_name}
            onChange={handleChange}
            placeholder="CSE, ECE, MEC (3 letters only)"
            className={errors.short_name ? 'error' : ''}
            maxLength="3"
          />
          {errors.short_name && <span className="error-message">{errors.short_name}</span>}
          <div className="input-hint">3 capital letters only (A-Z)</div>
        </label>
      </div>

      <div className="form-buttons">
        <button 
          type="submit" 
          className="submit-btn"
          disabled={isSubmitting || (deptIdExists && activeSection === 'add')}
        >
          {isSubmitting ? (isUpdate ? 'Updating...' : 'Adding...') : (isUpdate ? 'Update Department' : 'Add Department')}
        </button>
        
        <button 
          type="button" 
          className="clear-btn"
          onClick={clearForm}
        >
          Clear Form
        </button>
      </div>
    </form>
  );

  return (
    <div className="department-container">
      {/* Notification Popup */}
      <NotificationPopup message={message} onClose={closeMessage} />
      
      <header className="department-header">
        <button className="back-btn" onClick={handleBackToDashboard}>
          ← Back to Dashboard
        </button>
        <div className="header-center">
          <h1>Department Management</h1>
          <p>Manage department information</p>
        </div>
      </header>

      {/* Action Buttons */}
      <div className="action-buttons">
        <button
          className={`action-btn ${activeSection === 'add' ? 'active' : ''}`}
          onClick={() => {
            setActiveSection('add');
            clearForm();
            closeMessage();
          }}
        >
          <span className="btn-icon">➕</span>
          <span className="btn-text">Add Department</span>
        </button>
        <button
          className={`action-btn ${activeSection === 'update' ? 'active' : ''}`}
          onClick={() => {
            setActiveSection('update');
            clearForm();
            closeMessage();
          }}
        >
          <span className="btn-icon">✏️</span>
          <span className="btn-text">Update Department</span>
        </button>
        <button
          className={`action-btn ${activeSection === 'delete' ? 'active' : ''}`}
          onClick={() => {
            setActiveSection('delete');
            clearForm();
            closeMessage();
          }}
        >
          <span className="btn-icon">🗑️</span>
          <span className="btn-text">Delete Department</span>
        </button>
        <button
          className={`action-btn ${activeSection === 'view' ? 'active' : ''}`}
          onClick={() => {
            setActiveSection('view');
            clearForm();
            closeMessage();
            fetchDepartments();
          }}
        >
          <span className="btn-icon">👁️</span>
          <span className="btn-text">View Departments</span>
        </button>
      </div>

      <div className="department-content">
        {/* ADD DEPARTMENT SECTION */}
        {activeSection === 'add' && (
          <div className="department-form-card">
            <h2>Add New Department</h2>
            {renderDepartmentForm(false)}
          </div>
        )}

        {/* UPDATE DEPARTMENT SECTION */}
        {activeSection === 'update' && (
          <div className="department-form-card">
            <h2>Update Department</h2>
            
            {/* Department Selection */}
            <div className="selection-section">
              <h3>Select Department to Update</h3>
              <div className="department-dropdown">
                <select
                  value={selectedDeptId}
                  onChange={(e) => handleDeptSelection(e.target.value)}
                  className="dept-select"
                >
                  <option value="">-- Select Department --</option>
                  {departments.map(dept => (
                    <option key={dept.dept_id} value={dept.dept_id}>
                      {dept.full_name} ({dept.short_name})
                    </option>
                  ))}
                </select>
              </div>
              
              {selectedDept && (
                <div className="selected-dept-info">
                  <p>Selected: <strong>{selectedDept.full_name} ({selectedDept.short_name})</strong></p>
                </div>
              )}
            </div>

            {/* Update Form */}
            {selectedDept && renderDepartmentForm(true)}
          </div>
        )}

        {/* DELETE DEPARTMENT SECTION */}
        {activeSection === 'delete' && (
          <div className="department-form-card">
            <h2>Delete Department</h2>
            
            {/* Department Selection */}
            <div className="selection-section">
              <h3>Select Department to Delete</h3>
              <div className="department-dropdown">
                <select
                  value={selectedDeptId}
                  onChange={(e) => handleDeptSelection(e.target.value)}
                  className="dept-select"
                >
                  <option value="">-- Select Department --</option>
                  {departments.map(dept => (
                    <option key={dept.dept_id} value={dept.dept_id}>
                      {dept.full_name} ({dept.short_name})
                    </option>
                  ))}
                </select>
              </div>
              
              {selectedDept && (
                <div className="selected-dept-details">
                  <h3>Department Details</h3>
                  <div className="detail-row">
                    <span className="detail-label">Department ID:</span>
                    <span className="detail-value">{selectedDept.dept_id}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Full Name:</span>
                    <span className="detail-value">{selectedDept.full_name}</span>
                  </div>
                  <div className="detail-row">
                    <span className="detail-label">Short Name:</span>
                    <span className="detail-value">{selectedDept.short_name}</span>
                  </div>
                  
                  <div className="delete-warning">
                    <span className="warning-icon">⚠️</span>
                    <p>This action cannot be undone. All associated data will be lost.</p>
                  </div>
                  
                  <button
                    className="delete-confirm-btn"
                    onClick={handleDeleteDepartment}
                    disabled={loading}
                  >
                    {loading ? 'Deleting...' : '🗑️ Delete Department'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* VIEW DEPARTMENTS SECTION */}
        {activeSection === 'view' && (
          <div className="department-form-card">
            <h2>All Departments</h2>
            
            {loading ? (
              <div className="loading-container">
                <div className="loading-spinner"></div>
                <p>Loading departments...</p>
              </div>
            ) : departments.length === 0 ? (
              <div className="no-departments">
                <p>No departments found. Add departments using the "Add Department" section.</p>
              </div>
            ) : (
              <div className="departments-table-container">
                <div className="table-header">
                  <span className="total-departments">
                    Total Departments: {departments.length}
                  </span>
                  
                </div>
                
                <div className="departments-table">
                  <table>
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Full Name</th>
                        <th>Short Name</th>
                      </tr>
                    </thead>
                    <tbody>
                      {departments.map((dept, index) => (
                        <tr key={dept.dept_id} className={index % 2 === 0 ? 'even-row' : 'odd-row'}>
                          <td className="id-cell">{dept.dept_id}</td>
                          <td className="name-cell">{dept.full_name}</td>
                          <td className="short-cell">
                            <span className="short-badge">{dept.short_name}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Department;