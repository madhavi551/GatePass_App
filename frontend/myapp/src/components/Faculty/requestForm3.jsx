import React, { useState, useEffect } from "react";
import "../Faculty/requestForm3.css";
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
  

  // ✅ Set today's date on load
  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    setFormData((prev) => ({ ...prev, date: today }));
    console.log("Set default date to:", today);
  }, []);

useEffect(() => {
  const storedUser = localStorage.getItem("currentUser");

  if (storedUser) {
    try {
      const parsedUser = JSON.parse(storedUser);
      
      // Debug logging to see what's actually in localStorage
      console.log("=== REQUESTFORM DEBUG ===");
      console.log("Full parsed user:", parsedUser);
      console.log("Available keys:", Object.keys(parsedUser));
      console.log("Department from localStorage:", parsedUser.department);
      console.log("Name from localStorage:", parsedUser.name);
      console.log("EmpID from localStorage:", parsedUser.empid);

      // Use the correct field names - check for both possible cases
      const department = parsedUser.department || parsedUser.Department || "";
      const name = parsedUser.name || parsedUser.empname || "";
      const empid = parsedUser.empid || parsedUser.employeeId || "";

      setFormData(prev => ({
        ...prev,
        employeeName: name,
        employeeId: empid,
        department: department,
        date: new Date().toISOString().split("T")[0],
      }));

      console.log("Auto-filled form data:", {
        employeeName: name,
        employeeId: empid,
        department: department
      });

    } catch (error) {
      console.error("Error parsing user data:", error);
    }
  } else {
    console.warn("No currentUser found in localStorage");
    // You might want to redirect to login if no user is found
    // navigate("/");
  }
}, []);

  // ✅ Update min time when picker opens
  const updateMinTime = () => {
    const now = new Date();
    const currentTime = now.toTimeString().slice(0, 5);
    setMinTime(currentTime);
    console.log("Set min time to:", currentTime);
  };

  // ✅ Function to sanitize text input - allows only letters, spaces, and basic punctuation
  const sanitizeText = (text) => {
    // Allow letters (including accented characters), spaces, and basic punctuation
    return text.replace(/[^a-zA-Z\s.,!?;:'"-]/g, '');
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    console.log(`Field changed: ${name} = "${value}"`);

    // Special handling for purpose field - only allow text characters
    if (name === "purpose") {
      const sanitizedValue = sanitizeText(value);
      setFormData({
        ...formData,
        [name]: sanitizedValue,
      });
      return;
    }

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

  // Get the logged-in user's empid
  const loggedInUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
  const requesterEmpid = loggedInUser.empid || '';

  console.log("=== FORM SUBMISSION DEBUG ===");
  console.log("Logged in user:", loggedInUser);
  console.log("Requester empid:", requesterEmpid);

  if (!requesterEmpid) {
    alert("❌ You must be logged in to submit a request. Please log in first.");
    setLoading(false);
    return;
  }

  // Validate purpose field
  if (!formData.purpose.trim()) {
    alert("❌ Please enter a purpose for the visit");
    setLoading(false);
    return;
  }

  // Validate purpose contains only allowed characters
  const purposeRegex = /^[a-zA-Z\s.,!?;:'"-]+$/;
  if (!purposeRegex.test(formData.purpose.trim())) {
    alert("❌ Purpose can only contain letters, spaces, and basic punctuation (. , ! ? ; : ' \" -)");
    setLoading(false);
    return;
  }

  // Validate purpose length
  if (formData.purpose.trim().length < 5) {
    alert("❌ Purpose must be at least 5 characters long");
    setLoading(false);
    return;
  }

  // Prepare data for Django - CRITICAL: Use requesterEmpid for both empid and requester_empid
  const postData = {
    empid: requesterEmpid,  // This is what the backend filters by
    requester_empid: requesterEmpid,
    employee_name: formData.employeeName.trim(),
    employee_id: formData.employeeId.trim(),
    department: formData.department.trim(),
    date: formData.date,
    purpose: formData.purpose.trim(),
    out_time: formData.outTime.includes(":") ? formData.outTime : `${formData.outTime}:00`,
    in_time: formData.inTime.includes(":") ? formData.inTime : `${formData.inTime}:00`,
  };

  console.log("Post data to backend:", postData);

  try {
    const response = await axios.post(
      `${API_BASE_URL}/create-gatepass-request/`,
      postData,
      {
        headers: {
          'Content-Type': 'application/json',
        }
      }
    );

    console.log("Server response:", response.data);

    if (response.data.success) {
      alert("✅ Request Submitted Successfully! Awaiting HOD approval.");
      
      // CRITICAL: Force immediate refresh of dashboard
      localStorage.setItem('lastRequestTime', new Date().toISOString());
      localStorage.setItem('newRequestAdded', 'true');
      localStorage.setItem('forceRefreshDashboard', 'true');
      
      // Reset form but keep user's department
      setFormData({
        employeeName: formData.employeeName, // Keep the name
        employeeId: formData.employeeId, // Keep the ID
        department: loggedInUser.department || "",
        date: new Date().toISOString().split("T")[0],
        purpose: "",
        inTime: "",
        outTime: "",
      });

      // Force navigate with state to trigger refresh
      setTimeout(() => {
        navigate("/faculty-dashboard", { 
          replace: true,
          state: { 
            refreshRequests: true,
            timestamp: Date.now(),
            newRequest: true
          } 
        });
      }, 500);
    } else {
      alert(`❌ Error: ${response.data.message}`);
    }
  } catch (error) {
    console.error("Request failed:", error);
    alert(`❌ Failed to submit request: ${error.response?.data?.message || error.message}`);
  } finally {
    setLoading(false);
  }
};
  

  return (
    <div className="request-container">
      <div className="request-card">
        <div className="header-row">
          <button className="back-btn" onClick={() => navigate("/faculty-dashboard")}>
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
            <label>Employee Name </label>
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
            <input
              type="text"
              name="department"
              value={formData.department}
              readOnly
              className="form-input readonly-input"
            />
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
              placeholder="Enter purpose of visit (letters, spaces, and basic punctuation only)..."
              rows="4"
              minLength="5"
            ></textarea>
            <div className="input-hint" style={{ fontSize: '12px', color: '#666', marginTop: '5px' }}>
              Allowed: letters, spaces, and basic punctuation (. , ! ? ; : ' " -)
            </div>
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
              onClick={() => navigate("/faculty-dashboard")}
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