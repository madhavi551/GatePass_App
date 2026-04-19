import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "../Login/login.css";
import College from "../../assets/svr logo.png";

const Login = () => {
  const [empId, setEmpId] = useState(["", "", "", ""]);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  // Handle Employee ID input changes
  const handleEmpChange = (value, index) => {
    // First box accepts alphanumeric, others only numbers
    if (index === 0) {
      if (!/^[a-zA-Z0-9]?$/.test(value)) return;
    } else {
      if (!/^\d?$/.test(value)) return;
    }

    const newEmpId = [...empId];
    newEmpId[index] = value.toUpperCase();
    setEmpId(newEmpId);
    setError(""); // Clear any previous errors

    // Auto-focus next box
    if (value && index < 3) {
      document.getElementById(`emp-${index + 1}`).focus();
    }
  };

  // Handle backspace key for navigation
  const handleKeyDown = (e, index) => {
    if (e.key === "Backspace" && !empId[index] && index > 0) {
      document.getElementById(`emp-${index - 1}`).focus();
    }
  };

  // Handle Forgot Password
  const handleForgotPassword = async () => {
    const employeeId = empId.join("");

    if (employeeId.length < 4) {
      setError("Please enter complete Employee ID");
      return;
    }

    try {
      setLoading(true);
      setError("");
      
      console.log("📤 Sending forgot password request for:", employeeId);
      
      const response = await fetch("http://127.0.0.1:8000/forgot-password/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empid: employeeId }),
      });

      const data = await response.json();
      console.log("📥 Forgot password response:", data);

      if (data.status === true || data.status === "otp") {
        // Send OTP
        const otpResponse = await fetch("http://127.0.0.1:8000/send-otp/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ 
            empid: employeeId,
            source: 'forgot-password'
          }),
        });
        
        const otpData = await otpResponse.json();
        console.log("📥 OTP response:", otpData);
        
        if (otpData.status) {
          navigate("/otp", {
            state: { 
              empid: employeeId, 
              email: otpData.email || data.email,
              empname: otpData.empname || data.empname,
              source: 'forgot-password'
            },
          });
        } else {
          setError(otpData.message || "Failed to send OTP");
        }
      } else {
        setError(data.message || "Failed to process request");
      }
    } catch (err) {
      console.error("❌ Forgot password error:", err);
      setError("Server error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Handle Login Submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const employeeId = empId.join("");

    // Validation
    if (employeeId.length < 4 || !password) {
      setError("Please fill all fields");
      return;
    }

    setLoading(true);
    setError("");

    try {
      console.log("📤 Sending login request for employee ID:", employeeId);
      
      const response = await fetch("http://127.0.0.1:8000/login/", {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          empid: employeeId,
          password: password,
        }),
      });

      const data = await response.json();
      console.log("📥 Login response:", data);

      // Handle OTP flow (first time login)
      if (data.status === "otp") {
        console.log("✅ OTP flow triggered");
        navigate("/otp", { 
          state: { 
            empid: data.empid || employeeId, 
            email: data.email,
            empname: data.empname,
            source: 'first-login'
          } 
        });
        return;
      }

      // Handle successful login
      if (data.status === true) {
        console.log("✅ Login successful!");
        console.log("Full data from server:", data);
        
        // Validate role exists
        if (!data.role) {
          setError("Role missing from server response");
          setLoading(false);
          return;
        }

        // Clear any existing data first
        localStorage.clear();
        
        // Store individual items
        localStorage.setItem('empid', data.empid || employeeId);
        localStorage.setItem('role', data.role);
        localStorage.setItem('username', data.empname || employeeId);
        localStorage.setItem('email', data.email || '');
        localStorage.setItem('department', data.department || '');
        
        // Create and store the complete user object that dashboard expects
        const userObject = {
          name: data.empname || employeeId,
          role: data.role,
          empid: data.empid || employeeId,
          department: data.department || '',
          email: data.email || ''
        };
        
        // Store the complete user object as JSON string
        localStorage.setItem('currentUser', JSON.stringify(userObject));
        
        // Log what was stored
        console.log("📦 Data stored in localStorage:", {
          individual: {
            empid: localStorage.getItem('empid'),
            role: localStorage.getItem('role'),
            username: localStorage.getItem('username'),
          },
          currentUser: JSON.parse(localStorage.getItem('currentUser'))
        });
        
        // Clean and validate role
        const role = data.role.toLowerCase().trim();
        const dashboardPath = `/${role}-dashboard`;
        
        console.log("🚀 Attempting to navigate to:", dashboardPath);
        console.log("Current URL before navigation:", window.location.href);
        
        // Try navigation with a small delay to ensure state updates
        setTimeout(() => {
          navigate(dashboardPath, { replace: true });
        }, 100);
        
        return;
      }

      // Handle login failure
      console.error("❌ Login failed:", data);
      setError(data.message || "Login failed. Please check your credentials.");

    } catch (error) {
      console.error("❌ Login error:", error);
      setError("Server error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-form">
        <div className="login-card">
          {/* Left Section - Logo */}
          <div className="login-left">
            <img src={College} alt="College Logo" />
            <h2>Gate Pass App</h2>
          </div>

          {/* Right Section - Login Form */}
          <div className="login-right">
            <h1>Welcome</h1>
            <p>Please login to your account</p>

            {/* Error Message */}
            {error && (
              <div className="error-message" style={{ color: 'red', marginBottom: '10px' }}>
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <h3>Employee ID</h3>
              
              {/* OTP Style Input Boxes */}
              <div className="otp-boxes">
                {empId.map((digit, index) => (
                  <input
                    key={index}
                    id={`emp-${index}`}
                    type="text"
                    maxLength="1"
                    value={digit}
                    onChange={(e) => handleEmpChange(e.target.value, index)}
                    onKeyDown={(e) => handleKeyDown(e, index)}
                    required
                    disabled={loading}
                    title={index === 0 ? "Enter letter or number" : "Enter number only"}
                    className={index === 0 ? "first-box" : ""}
                    autoFocus={index === 0}
                  />
                ))}
              </div>

              {/* Password Input */}
              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
              />

              {/* Forgot Password Link */}
              <div className="forgot-password">
                <span
                  style={{ 
                    cursor: loading ? "not-allowed" : "pointer", 
                    color: "#4338ca",
                    opacity: loading ? 0.6 : 1
                  }}
                  onClick={loading ? undefined : handleForgotPassword}
                >
                  Forgot Password?
                </span>
              </div>

              {/* Submit Button */}
              <button 
                type="submit" 
                disabled={loading}
                style={{
                  opacity: loading ? 0.7 : 1,
                  cursor: loading ? "not-allowed" : "pointer"
                }}
              >
                {loading ? (
                  <>
                    <span className="spinner"></span>
                    Processing...
                  </>
                ) : (
                  "Login"
                )}
              </button>
            </form>

            
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;