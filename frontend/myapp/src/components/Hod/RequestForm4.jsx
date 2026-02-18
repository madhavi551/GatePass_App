import React, { useState, useEffect } from "react";
import "../Hod/RequestForm4.css";
import { useNavigate } from "react-router-dom";
import axios from "axios";

// ✅ Create axios instance with proper config
const API = axios.create({
  baseURL: 'http://localhost:8000',
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // Important for Django sessions/CSRF
});

// ✅ Add request interceptor to include CSRF token
API.interceptors.request.use(
  (config) => {
    const csrfToken = getCookie('csrftoken');
    if (csrfToken) {
      config.headers['X-CSRFToken'] = csrfToken;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// ✅ Helper function to get CSRF token from cookies
function getCookie(name) {
  let cookieValue = null;
  if (document.cookie && document.cookie !== '') {
    const cookies = document.cookie.split(';');
    for (let i = 0; i < cookies.length; i++) {
      const cookie = cookies[i].trim();
      if (cookie.substring(0, name.length + 1) === (name + '=')) {
        cookieValue = decodeURIComponent(cookie.substring(name.length + 1));
        break;
      }
    }
  }
  return cookieValue;
}

const RequestForm = () => {
  const navigate = useNavigate();
  const [minTime, setMinTime] = useState("");
  const [loading, setLoading] = useState(false);
  const [csrfToken, setCsrfToken] = useState("");

  const [formData, setFormData] = useState({
    employeeName: "",
    employeeId: "",
    department: "",
    date: "",
    purpose: "",
    inTime: "",
    outTime: "",
  });

  // ✅ Function to sanitize text input - allows only letters, spaces, and basic punctuation
  const sanitizeText = (text) => {
    // Allow letters (including accented characters), spaces, and basic punctuation
    return text.replace(/[^a-zA-Z\s.,!?;:'"-]/g, '');
  };

  // ✅ Fetch CSRF token on mount
  useEffect(() => {
    const fetchCsrfToken = async () => {
      try {
        // Get CSRF token from Django
        const response = await axios.get('http://localhost:8000/csrf_token/', {
          withCredentials: true
        });
        if (response.data.csrfToken) {
          setCsrfToken(response.data.csrfToken);
          // Set default header
          axios.defaults.headers.common['X-CSRFToken'] = response.data.csrfToken;
        }
      } catch (error) {
        console.warn("Could not fetch CSRF token:", error);
      }
    };
    
    fetchCsrfToken();
  }, []);

  // ✅ Set today's date on load
  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    setFormData((prev) => ({ ...prev, date: today }));
  }, []);

  // ✅ Auto-fill form from logged-in HOD (FIXED: Added cleanup)
  useEffect(() => {
    let isMounted = true;
    
    const autoFillForm = () => {
      const storedUser = localStorage.getItem("currentUser");

      if (storedUser && isMounted) {
        try {
          const parsedUser = JSON.parse(storedUser);
          
          console.log("Auto-filling from HOD data:", parsedUser);

          const department = parsedUser.department || parsedUser.Department || "";
          const name = parsedUser.name || parsedUser.empname || "";
          const empid = parsedUser.empid || parsedUser.employeeId || "";

          if (isMounted) {
            setFormData(prev => ({
              ...prev,
              employeeName: name,
              employeeId: empid,
              department: department,
              date: new Date().toISOString().split("T")[0],
            }));
          }

        } catch (error) {
          console.error("Error parsing user data:", error);
        }
      } else if (!storedUser && isMounted) {
        console.warn("No currentUser found in localStorage");
        navigate("/"); // Redirect to login if no user
      }
    };

    autoFillForm();
    
    return () => {
      isMounted = false; // Cleanup function
    };
  }, [navigate]);

  // ✅ Update min time when picker opens
  const updateMinTime = () => {
    const now = new Date();
    const currentTime = now.toTimeString().slice(0, 5);
    setMinTime(currentTime);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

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

  // ✅ MODIFIED: Handle form submission with CSRF token
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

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
    if (formData.purpose.trim().length < 10) {
      alert("❌ Purpose must be at least 10 characters long");
      setLoading(false);
      return;
    }

    // Get the logged-in HOD's details
    const loggedInUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
    const hodEmpid = loggedInUser.empid || '';
    const hodName = loggedInUser.name || 'HOD';
    const hodDepartment = loggedInUser.department || '';

    if (!hodEmpid) {
      alert("❌ You must be logged in as HOD to submit a request.");
      setLoading(false);
      return;
    }

    // Generate a temporary ID for immediate display
    const tempRequestId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Prepare the request object for immediate display
    const immediateRequest = {
      id: tempRequestId,
      requester_empid: hodEmpid,
      requester_name: hodName,
      employee_name: formData.employeeName.trim(),
      employee_id: formData.employeeId.trim(),
      department: formData.department.trim(),
      date: formData.date,
      purpose: formData.purpose.trim(),
      out_time: formData.outTime.includes(":") ? formData.outTime : `${formData.outTime}:00`,
      in_time: formData.inTime.includes(":") ? formData.inTime : `${formData.inTime}:00`,
      status: "pending_principal",
      submitted_at: new Date().toISOString(),
      is_temp: true, // Mark as temporary until server confirms
      hod_approved: true,
      hod_approved_by: hodName,
      hod_approval_date: new Date().toISOString(),
    };

    // ✅ STEP 1: Immediately add to localStorage for instant display
    const existingRequests = JSON.parse(localStorage.getItem('hodSubmittedRequests') || '[]');
    const updatedRequests = [immediateRequest, ...existingRequests]; // Add to top
    localStorage.setItem('hodSubmittedRequests', JSON.stringify(updatedRequests));
    localStorage.setItem('lastRequestTime', new Date().toISOString());
    localStorage.setItem('newRequestAdded', 'true');

    // Prepare data to send to Principal
    const postData = {
      // Requester is the HOD
      requester_empid: hodEmpid,
      requester_name: hodName,
      requester_role: 'hod',
      requester_department: hodDepartment,
      
      // Visitor details
      employee_name: formData.employeeName.trim(),
      employee_id: formData.employeeId.trim(),
      department: formData.department.trim(),
      visitor_name: formData.employeeName.trim(),
      
      // Request details
      date: formData.date,
      purpose: formData.purpose.trim(),
      out_time: formData.outTime.includes(":") ? formData.outTime : `${formData.outTime}:00`,
      in_time: formData.inTime.includes(":") ? formData.inTime : `${formData.inTime}:00`,
      
      // Set status to go to Principal
      status: "pending_principal",
      
      // HOD has approved it
      hod_approved: true,
      hod_approval_date: new Date().toISOString(),
      hod_approved_by: hodName,
      hod_empid: hodEmpid,
      
      // Principal approval pending
      principal_approved: false,
      principal_approval_date: null,
      principal_approved_by: null,
    };
    
    console.log("Sending to Principal:", postData);

    try {
      // ✅ Use the API instance with CSRF token
      const response = await API.post('/create-gatepass/', postData);

      console.log("Response from server:", response.data);

      if (response.data.success) {
        // ✅ STEP 2: Update the temporary request with real ID
        const finalRequest = {
          ...immediateRequest,
          id: response.data.request_id,
          is_temp: false,
          database_id: response.data.request_id,
        };

        // Replace temporary request with final one
        const finalRequests = updatedRequests.map(req => 
          req.id === tempRequestId ? finalRequest : req
        );
        localStorage.setItem('hodSubmittedRequests', JSON.stringify(finalRequests));
        
        alert("✅ Request submitted successfully! Sent to Principal for final approval.");
        
        // Reset form
        setFormData({
          employeeName: "",
          employeeId: "",
          department: hodDepartment,
          date: new Date().toISOString().split("T")[0],
          purpose: "",
          inTime: "",
          outTime: "",
        });

        // ✅ STEP 3: Navigate with success message and request data
        setTimeout(() => {
          navigate("/hod-dashboard", { 
            replace: true,
            state: { 
              showSuccess: true,
              message: "Request sent to Principal for approval",
              requestId: response.data.request_id,
              newRequest: finalRequest // Pass the new request data
            } 
          });
        }, 1000);
      } else {
        alert(`❌ Error: ${response.data.message || 'Request failed'}`);
      }
    } catch (error) {
      console.error("Submission failed:", error);
      
      // Update request status to failed
      const failedRequest = {
        ...immediateRequest,
        status: "failed",
        error_message: "Submission failed",
      };
      
      const failedRequests = updatedRequests.map(req => 
        req.id === tempRequestId ? failedRequest : req
      );
      localStorage.setItem('hodSubmittedRequests', JSON.stringify(failedRequests));
      
      let errorMessage = "Failed to submit request. Please try again.";
      
      if (error.response) {
        console.error("Response status:", error.response.status);
        console.error("Response data:", error.response.data);
        
        if (error.response.status === 403) {
          if (error.response.data.detail === "Authentication credentials were not provided.") {
            errorMessage = "Session expired. Please log in again.";
            localStorage.removeItem('currentUser');
            setTimeout(() => navigate('/'), 1500);
          } else if (error.response.data.detail === "CSRF Failed: CSRF token missing or incorrect.") {
            errorMessage = "Security token expired. Please refresh the page and try again.";
            // Refresh CSRF token
            const token = getCookie('csrftoken');
            if (token) {
              axios.defaults.headers.common['X-CSRFToken'] = token;
            }
          }
        } else if (error.response.data.message) {
          errorMessage = error.response.data.message;
        }
      }
      
      alert(`❌ ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="request-container">
      <div className="request-card">
        <div className="header-row">
          <button 
            className="back-btn" 
            onClick={() => navigate("/hod-dashboard")}
            type="button"
          >
            ← Back to Dashboard
          </button>
        </div>

        <h2 className="request-title">Gate Pass Slip</h2>
        

        <form onSubmit={handleSubmit} className="request-form">
          <div className="form-row">
            <div className="form-group">
              <label>Employee Name </label>
              <input
                type="text"
                name="employeeName"
                value={formData.employeeName}
                onChange={handleChange}
                required
                placeholder="Enter employee/visitor name"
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
          </div>

          <div className="form-row">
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
                min={new Date().toISOString().split('T')[0]}
              />
            </div>
          </div>

          <div className="form-group full">
            <label>Purpose </label>
            <textarea
              name="purpose"
              value={formData.purpose}
              onChange={handleChange}
              required
              placeholder="Enter purpose of visit/leave (letters, spaces, and basic punctuation only)..."
              rows="4"
              minLength="10"
            ></textarea>
            <div className="input-hint" style={{ fontSize: '12px', color: '#666', marginTop: '5px' }}>
              Allowed: letters, spaces, and basic punctuation (. , ! ? ; : ' " -)
            </div>
          </div>

          <div className="time-group">
            <div className="form-group">
              <label>Applied Time </label>
              <input
                type="time"
                name="outTime"
                value={formData.outTime}
                min={minTime}
                onFocus={updateMinTime}
                onChange={handleChange}
                required
              />
              <div className="time-hint">Earliest: {minTime || '--:--'}</div>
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
              <div className="time-hint">Auto-calculated (1 hour later)</div>
            </div>
          </div>

          <div className="form-note">
            <strong>Note:</strong> This request will be sent directly to the Principal for approval.
            You can track the status from your dashboard.
          </div>

          <div className="form-actions">
            <button 
              className="submit-btn" 
              type="submit" 
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="btn-spinner"></span>
                  Sending to Principal...
                </>
              ) : "Submit to Principal"}
            </button>

            <button 
              type="button" 
              className="cancel-btn"
              onClick={() => navigate("/hod-dashboard")}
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