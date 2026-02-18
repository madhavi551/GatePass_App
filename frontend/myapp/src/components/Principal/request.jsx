import React, { useState, useEffect } from "react";
import "../Principal/RequestForm2.css";
import { useNavigate } from "react-router-dom";
import axios from "axios";

const RequestForm = () => {
  const navigate = useNavigate();
  const [minTime, setMinTime] = useState("");
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingDepartments, setLoadingDepartments] = useState(false);
  const [debugInfo, setDebugInfo] = useState("");

  const API_BASE_URL = 'http://localhost:8000';

  const [formData, setFormData] = useState({
    employeeName: "",
    employeeId: "",
    department: "",
    date: "",
    purpose: "",
    inTime: "",
    outTime: "",
  });

  // ✅ Fetch departments on load
  useEffect(() => {
    const fetchDepartments = async () => {
      try {
        setLoadingDepartments(true);
        console.log("Fetching departments from:", `${API_BASE_URL}/get-departments/`);
        const response = await axios.get(`${API_BASE_URL}/get-departments/`);
        
        console.log("Departments API Response:", response.data);
        
        if (response.data && response.data.success) {
          const departmentsData = response.data.departments || 
                                 response.data.data || 
                                 response.data;
          
          console.log("Departments data extracted:", departmentsData);
          
          if (Array.isArray(departmentsData)) {
            setDepartments(departmentsData);
            console.log(`Loaded ${departmentsData.length} departments`);
          } else {
            console.error("Departments data is not an array:", departmentsData);
            setDepartments([]);
          }
        } else {
          console.error("API did not return success:", response.data);
          setDepartments([]);
        }
      } catch (error) {
        console.error("Error fetching departments:", error);
        setDebugInfo(`Department fetch error: ${error.message}`);
        setDepartments([]);
      } finally {
        setLoadingDepartments(false);
      }
    };

    fetchDepartments();
  }, []);

  // ✅ Set today's date on load
  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    setFormData((prev) => ({ ...prev, date: today }));
    console.log("Set default date to:", today);
  }, []);

  // ✅ Update min time when picker opens
  const updateMinTime = () => {
    const now = new Date();
    const currentTime = now.toTimeString().slice(0, 5);
    setMinTime(currentTime);
    console.log("Set min time to:", currentTime);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    console.log(`Field changed: ${name} = "${value}"`);

    if (name === "outTime") {
      if (!value) return;

      const now = new Date();
      const currentTime = now.toTimeString().slice(0, 5);

      if (value < currentTime) {
        alert("Please select a future time ⏳");
        return;
      }

      const [hours, minutes] = value.split(":").map(Number);

      let newHour = hours + 1;
      if (newHour >= 24) newHour -= 24;

      const formattedHour = newHour.toString().padStart(2, "0");
      const newInTime = `${formattedHour}:${minutes.toString().padStart(2, "0")}`;

      console.log(`Out time: ${value}, Auto-calculated in time: ${newInTime}`);

      setFormData({
        ...formData,
        outTime: value,
        inTime: newInTime,
      });
    } else {
      setFormData({
        ...formData,
        [name]: value,
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setDebugInfo("");

    // Validate all fields are filled
    const requiredFields = ['employeeName', 'employeeId', 'department', 'date', 'purpose', 'outTime', 'inTime'];
    const missingFields = requiredFields.filter(field => {
      const value = formData[field];
      return !value || value.trim() === '';
    });
    
    if (missingFields.length > 0) {
      alert(`❌ Missing required fields: ${missingFields.join(', ')}`);
      setLoading(false);
      return;
    }

    console.log("=== FORM VALIDATION PASSED ===");
    console.log("Form data state:", formData);

    // Prepare data for Django - ensure no empty strings
    const postData = {
      employee_name: formData.employeeName.trim(),
      employee_id: formData.employeeId.trim(),
      department: formData.department.trim(),
      date: formData.date,
      purpose: formData.purpose.trim(),
      out_time: formData.outTime.includes(":") ? `${formData.outTime}:00` : "00:00:00",
      in_time: formData.inTime.includes(":") ? `${formData.inTime}:00` : "00:00:00",
    };

    console.log("=== DATA PREPARED FOR DJANGO ===");
    console.log("Post data:", postData);
    console.log("JSON stringified:", JSON.stringify(postData, null, 2));

    // Double-check no empty values
    for (const [key, value] of Object.entries(postData)) {
      if (!value && value !== 0) {
        console.error(`❌ ERROR: ${key} is empty!`);
        alert(`❌ Error: ${key.replace('_', ' ')} cannot be empty`);
        setLoading(false);
        return;
      }
    }

    try {
      console.log("=== SENDING REQUEST ===");
      console.log("URL:", `${API_BASE_URL}/create-gatepass-request/`);
      
      // Make the request with detailed logging
      const response = await axios.post(
        `${API_BASE_URL}/create-gatepass-request/`,
        postData,
        {
          headers: {
            'Content-Type': 'application/json',
          },
          transformRequest: [(data) => {
            console.log("Axios is sending:", data);
            return JSON.stringify(data);
          }],
          transformResponse: [(data) => {
            console.log("Axios received raw response:", data);
            try {
              return JSON.parse(data);
            } catch (e) {
              return data;
            }
          }]
        }
      );

      console.log("=== SERVER RESPONSE ===");
      console.log("Response status:", response.status);
      console.log("Response data:", response.data);

      if (response.data.success) {
        alert("✅ Request Submitted Successfully!");
        
        // Reset form
        setFormData({
          employeeName: "",
          employeeId: "",
          department: "",
          date: new Date().toISOString().split("T")[0],
          purpose: "",
          inTime: "",
          outTime: "",
        });

        // Navigate back after a short delay
        setTimeout(() => {
          navigate("/principal-dashboard");
        }, 1500);
      } else {
        alert(`❌ Error: ${response.data.message}`);
      }
    } catch (error) {
      console.error("=== REQUEST FAILED ===");
      console.error("Full error:", error);
      
      let errorMessage = "Failed to submit request. ";
      
      if (error.response) {
        console.error("Response status:", error.response.status);
        console.error("Response data:", error.response.data);
        console.error("Response headers:", error.response.headers);
        
        if (error.response.data) {
          // Show the actual error message
          if (error.response.data.message) {
            errorMessage = error.response.data.message;
          } else if (error.response.data.error) {
            errorMessage = error.response.data.error;
          } else if (typeof error.response.data === 'string') {
            errorMessage = error.response.data;
          } else {
            errorMessage = JSON.stringify(error.response.data);
          }
          
          setDebugInfo(`Server error ${error.response.status}: ${errorMessage}`);
        }
      } else if (error.request) {
        console.error("No response received:", error.request);
        errorMessage = "No response from server. Check if backend is running.";
        setDebugInfo("No response from server. Check backend connection.");
      } else {
        console.error("Request setup error:", error.message);
        errorMessage = error.message;
        setDebugInfo(`Request error: ${error.message}`);
      }
      
      alert(`❌ ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  // Simple test function
  

  return (
    <div className="request-container">
      <div className="request-card">
        <div className="header-row">
          <button className="back-btn" onClick={() => navigate("/principal-dashboard")}>
            ← Back to Dashboard
          </button>
          
         
        </div>

        <h2 className="request-title">Gate Pass Slip</h2>
        
        {debugInfo && (
          <div className="debug-info">
            <strong>Debug Info:</strong>
            <pre>{debugInfo}</pre>
          </div>
        )}

        <form onSubmit={handleSubmit} className="request-form">
          <div className="form-group">
            <label>Employee Name</label>
            <input
              type="text"
              name="employeeName"
              value={formData.employeeName}
              onChange={handleChange}
              required
              placeholder="Enter employee name"
              minLength="2"
            />
          </div>

          <div className="form-group">
            <label>Employee ID </label>
            <input
              type="text"
              name="employeeId"
              value={formData.employeeId}
              onChange={handleChange}
              required
              placeholder="Enter employee ID"
              minLength="2"
            />
          </div>

          <div className="form-group">
            <label>Department </label>
            <div className="department-dropdown-container">
              <select
                name="department"
                value={formData.department}
                onChange={handleChange}
                required
                className="form-input department-select"
                disabled={loadingDepartments}
              >
                <option value="">Select Department</option>
                {departments.map((dept, index) => {
                  const deptName = dept.name || dept.full_name || dept.department_name || dept.dept_name || "Department";
                  const deptValue = dept.short_name || dept.name || dept.id || dept.dept_id || index.toString();
                  
                  return (
                    <option key={index} value={deptValue}>
                      {deptName}
                    </option>
                  );
                })}
              </select>
              {loadingDepartments && (
                <div className="dropdown-loading">
                  <span className="small-spinner"></span> Loading departments...
                </div>
              )}
              {!loadingDepartments && departments.length === 0 && (
                <div className="dropdown-empty">
                  No departments found. Please add departments first.
                </div>
              )}
            </div>
          </div>

          <div className="form-group">
            <label>Date </label>
            <input
              type="date"
              name="date"
              value={formData.date}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group full">
            <label>Purpose </label>
            <textarea
              name="purpose"
              value={formData.purpose}
              onChange={handleChange}
              required
              placeholder="Enter purpose of visit..."
              rows="4"
              minLength="5"
            ></textarea>
          </div>

          <div className="time-group">
            <div className="form-group">
              <label> Applied Time </label>
              <input
                type="time"
                name="outTime"
                value={formData.outTime}
                min={minTime}
                onFocus={updateMinTime}
                onChange={handleChange}
                required
              />
              <div className="time-hint">Min: {minTime || '--:--'}</div>
            </div>

            <div className="form-group">
              <label>In Time </label>
              <input
                type="time"
                name="inTime"
                value={formData.inTime}
                readOnly
                required
                className="readonly-input"
              />
              <div className="time-hint">Auto-calculated</div>
            </div>
          </div>


          <div className="form-actions">
            <button 
              className="submit-btn" 
              type="submit" 
              disabled={loading || loadingDepartments}
            >
              {loading ? (
                <>
                  <span className="btn-spinner"></span>
                  Submitting...
                </>
              ) : "Submit Request"}
            </button>
            
            <button 
              type="button" 
              className="cancel-btn"
              onClick={() => navigate("/Admin-dashboard")}
            >
              Cancel
            </button>
          </div>

          
        </form>
      </div>
    </div>
  );
};

export default RequestForm;