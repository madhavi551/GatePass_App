'use client';
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import '../SuperAdmin/Reports.css';

const API_BASE_URL = 'http://localhost:8000';

const Reports = () => {
  const navigate = useNavigate();
  
  // State for user authentication
  const [user, setUser] = useState({
    name: "",
    role: "",
    email: "",
    empid: ""
  });

  // State for report type
  const [reportType, setReportType] = useState('daily');
  
  // State for date filters
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  
  // State for filter dropdowns
  const [departments, setDepartments] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loadingDropdowns, setLoadingDropdowns] = useState(false);
  
  // State for selected filters
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedRole, setSelectedRole] = useState('');
  
  // State for report data
  const [reportData, setReportData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filteredData, setFilteredData] = useState([]);

  // Check authentication
  useEffect(() => {
    const storedUser = localStorage.getItem("currentUser");
    if (storedUser) {
      const parsedUser = JSON.parse(storedUser);
      setUser({
        name: parsedUser.name,
        role: parsedUser.role,
        email: parsedUser.email || "",
        empid: parsedUser.empid
      });
    } else {
      navigate("/");
    }
  }, [navigate]);

  // Fetch departments and roles on component mount
  useEffect(() => {
    fetchDepartments();
    fetchRoles();
  }, []);

  // Fetch departments from API
  const fetchDepartments = async () => {
    setLoadingDropdowns(true);
    try {
      console.log("Fetching departments...");
      const response = await axios.get(`${API_BASE_URL}/get-departments/`);
      console.log("Departments response:", response.data);
      
      if (response.data.success) {
        // Handle different possible response structures
        let departmentsData = [];
        if (Array.isArray(response.data.departments)) {
          departmentsData = response.data.departments;
        } else if (Array.isArray(response.data.data)) {
          departmentsData = response.data.data;
        } else {
          console.warn("Unexpected departments data structure:", response.data);
        }
        
        setDepartments(departmentsData);
      } else {
        console.error("Failed to fetch departments:", response.data.message);
        setDepartments([]);
      }
    } catch (error) {
      console.error('Error fetching departments:', error);
      setDepartments([]);
    } finally {
      setLoadingDropdowns(false);
    }
  };

  // Fetch roles from API
  const fetchRoles = async () => {
    setLoadingDropdowns(true);
    try {
      console.log("Fetching roles...");
      const response = await axios.get(`${API_BASE_URL}/get-roles/`);
      console.log("Roles response:", response.data);
      
      if (response.data.success) {
        // Handle different possible response structures
        let rolesData = [];
        if (Array.isArray(response.data.roles)) {
          rolesData = response.data.roles;
        } else if (Array.isArray(response.data.data)) {
          rolesData = response.data.data;
        } else {
          console.warn("Unexpected roles data structure:", response.data);
        }
        
        setRoles(rolesData);
      } else {
        console.error("Failed to fetch roles:", response.data.message);
        setRoles([]);
      }
    } catch (error) {
      console.error('Error fetching roles:', error);
      setRoles([]);
    } finally {
      setLoadingDropdowns(false);
    }
  };

  // Fetch report data based on type
  const fetchReportData = async () => {
    setLoading(true);
    try {
      let endpoint = '';
      let params = {};
      
      if (reportType === 'daily') {
        endpoint = `${API_BASE_URL}/get-daily-reports/`;
        params = { date: selectedDate };
      } else {
        endpoint = `${API_BASE_URL}/get-monthly-reports/`;
        params = { month: selectedMonth, year: selectedYear };
      }
      
      console.log(`Fetching ${reportType} reports with params:`, params);
      const response = await axios.get(endpoint, { params });
      console.log("Report data response:", response.data);
      
      if (response.data.success) {
        const data = response.data.data || [];
        setReportData(data);
        setFilteredData(data);
      } else {
        setReportData([]);
        setFilteredData([]);
      }
    } catch (error) {
      console.error('Error fetching report data:', error);
      setReportData([]);
      setFilteredData([]);
    } finally {
      setLoading(false);
    }
  };

  // Apply filters when department or role changes
  useEffect(() => {
    if (reportData.length > 0) {
      let filtered = [...reportData];
      
      if (selectedDepartment) {
        filtered = filtered.filter(item => 
          item.department === selectedDepartment || 
          item.department_name === selectedDepartment ||
          item.dept === selectedDepartment
        );
      }
      
      if (selectedRole) {
        filtered = filtered.filter(item => 
          item.role === selectedRole || 
          item.role_name === selectedRole
        );
      }
      
      setFilteredData(filtered);
    }
  }, [selectedDepartment, selectedRole, reportData]);

  // Handle report type change
  const handleReportTypeChange = (type) => {
    setReportType(type);
    setReportData([]);
    setFilteredData([]);
    setSelectedDepartment('');
    setSelectedRole('');
  };

  // Handle generate report button click
  const handleGenerateReport = () => {
    fetchReportData();
  };

  // Handle export to CSV
  const handleExportCSV = () => {
    if (filteredData.length === 0) return;
    
    const headers = ['S.No', 'Employee ID', 'Name', 'Department', 'Role', 'Purpose', 'Out Time', 'In Time'];
    const csvData = filteredData.map((item, index) => [
      index + 1,
      item.employee_id || item.empid || 'N/A',
      item.employee_name || item.name || 'N/A',
      item.department || item.department_name || 'N/A',
      item.role || item.role_name || 'N/A',
      item.purpose || 'N/A',
      item.out_time || item.outTime || '--:--',
      item.in_time || item.inTime || '--:--'
    ]);
    
    const csvContent = [headers, ...csvData]
      .map(row => row.join(','))
      .join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reportType}_report_${selectedDate || `${selectedMonth}_${selectedYear}`}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // Handle print
  const handlePrint = () => {
    window.print();
  };

  // Format date for display
  const formatDate = (dateString) => {
    if (!dateString) return '--:--';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric'
      });
    } catch (error) {
      return dateString;
    }
  };

  // Format time for display
  const formatTime = (timeString) => {
    if (!timeString) return '--:--';
    return timeString;
  };

  // Get current month name
  const getMonthName = (month) => {
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 
                    'July', 'August', 'September', 'October', 'November', 'December'];
    return months[month - 1];
  };

  // Get display name for department
  const getDepartmentDisplayName = (dept) => {
    return dept.full_name || dept.name || 'Unknown Department';
  };

  // Get display name for role
  const getRoleDisplayName = (role) => {
    return role.role_name || role.name || 'Unknown Role';
  };

  return (
    <div className="reports-container">
      {/* Header with back button */}
      <div className="reports-header">
        <button className="back-btn" onClick={() => navigate('/superAdmin-dashboard')}>
          ← Back to Dashboard
        </button>
        <h1>Reports</h1>
        <div className="header-actions">
          <button className="export-btn" onClick={handleExportCSV} disabled={filteredData.length === 0}>
            📥 Export CSV
          </button>
          <button className="print-btn" onClick={handlePrint} disabled={filteredData.length === 0}>
            🖨️ Print
          </button>
        </div>
      </div>

      {/* Report Type Tabs */}
      <div className="report-tabs">
        <button 
          className={`tab-btn ${reportType === 'daily' ? 'active' : ''}`}
          onClick={() => handleReportTypeChange('daily')}
        >
          Daily Report
        </button>
        <button 
          className={`tab-btn ${reportType === 'monthly' ? 'active' : ''}`}
          onClick={() => handleReportTypeChange('monthly')}
        >
          Monthly Report
        </button>
      </div>

      {/* Filters Section */}
      <div className="filters-section">
        {/* Date/Time Filters */}
        <div className="date-filters">
          {reportType === 'daily' ? (
            <div className="filter-group">
              <label>Select Date:</label>
              <input 
                type="date" 
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="date-input"
              />
            </div>
          ) : (
            <>
              <div className="filter-group">
                <label>Month:</label>
                <select 
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                  className="select-input"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(month => (
                    <option key={month} value={month}>
                      {getMonthName(month)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="filter-group">
                <label>Year:</label>
                <select 
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                  className="select-input"
                >
                  {[2024, 2025, 2026, 2027, 2028].map(year => (
                    <option key={year} value={year}>{year}</option>
                  ))}
                </select>
              </div>
            </>
          )}
          
          <button 
            className="generate-btn"
            onClick={handleGenerateReport}
            disabled={loading}
          >
            {loading ? 'Generating...' : 'Generate Report'}
          </button>
        </div>

        {/* Filter Dropdowns */}
        <div className="filter-dropdowns">
          <div className="filter-group">
            <label>Department:</label>
            <select 
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="select-input"
              disabled={loadingDropdowns}
            >
              <option value="">All Departments</option>
              {departments.length > 0 ? (
                departments.map((dept) => (
                  <option key={dept.id || dept.dept_id} value={dept.full_name || dept.name}>
                    {getDepartmentDisplayName(dept)}
                  </option>
                ))
              ) : (
                <option value="" disabled>No departments available</option>
              )}
            </select>
          </div>

          <div className="filter-group">
            <label>Role:</label>
            <select 
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="select-input"
              disabled={loadingDropdowns}
            >
              <option value="">All Roles</option>
              {roles.length > 0 ? (
                roles.map((role) => (
                  <option key={role.id} value={role.role_name || role.name}>
                    {getRoleDisplayName(role)}
                  </option>
                ))
              ) : (
                <option value="" disabled>No roles available</option>
              )}
            </select>
          </div>

          {(selectedDepartment || selectedRole) && (
            <button 
              className="clear-filters-btn"
              onClick={() => {
                setSelectedDepartment('');
                setSelectedRole('');
              }}
            >
              Clear Filters
            </button>
          )}
        </div>

        {/* Summary Stats */}
        {filteredData.length > 0 && (
          <div className="summary-stats">
            <div className="stat-item">
              <span className="stat-label">Total Records:</span>
              <span className="stat-value">{filteredData.length}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Report Period:</span>
              <span className="stat-value">
                {reportType === 'daily' 
                  ? formatDate(selectedDate)
                  : `${getMonthName(selectedMonth)} ${selectedYear}`}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Reports Table */}
      <div className="table-container">
        {loading ? (
          <div className="loading-spinner">Loading reports...</div>
        ) : filteredData.length > 0 ? (
          <table className="reports-table">
            <thead>
              <tr>
                <th>S.No</th>
                <th>Employee ID</th>
                <th>Name</th>
                <th>Department</th>
                <th>Role</th>
                <th>Purpose</th>
                <th>Out Time</th>
                <th>In Time</th>
              </tr>
            </thead>
            <tbody>
              {filteredData.map((item, index) => (
                <tr key={item.id || index}>
                  <td>{index + 1}</td>
                  <td>{item.employee_id || item.empid || 'N/A'}</td>
                  <td>{item.employee_name || item.name || 'N/A'}</td>
                  <td>{item.department || item.department_name || 'N/A'}</td>
                  <td>{item.role || item.role_name || 'N/A'}</td>
                  <td>{item.purpose || 'N/A'}</td>
                  <td>{formatTime(item.out_time || item.outTime)}</td>
                  <td>{formatTime(item.in_time || item.inTime)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="no-data">
            <p>No data available. Please generate a report.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Reports;