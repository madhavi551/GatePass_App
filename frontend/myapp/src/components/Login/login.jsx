import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "../Login/login.css";
import College from "../../assets/svr logo.png";

const Login = () => {
  const [empId, setEmpId] = useState(["", "", "", ""]);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();

  // ✅ MODIFIED: First box accepts letters & numbers, others only numbers
  const handleEmpChange = (value, index) => {
    // For first box (index 0), accept alphanumeric (letters and numbers)
    if (index === 0) {
      // Allow only alphanumeric characters (single character)
      if (!/^[a-zA-Z0-9]?$/.test(value)) return;
    } 
    // For other boxes (index 1, 2, 3), accept only numbers
    else {
      if (!/^\d?$/.test(value)) return;
    }

    const newEmpId = [...empId];
    newEmpId[index] = value.toUpperCase(); // Convert to uppercase for first box
    setEmpId(newEmpId);

    // Auto-focus to next box if value entered
    if (value && index < 3) {
      document.getElementById(`emp-${index + 1}`).focus();
    }
  };

  const handleKeyDown = (e, index) => {
    if (e.key === "Backspace" && !empId[index] && index > 0) {
      document.getElementById(`emp-${index - 1}`).focus();
    }
  };

  const handleForgot = async () => {
  const employeeId = empId.join("");

  if (employeeId.length < 4) {
    alert("Please enter Employee ID first");
    return;
  }

  try {
    setLoading(true);
    console.log("📤 Sending forgot password request for:", employeeId);
    
    const res = await fetch("http://127.0.0.1:8000/forgot-password/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ empid: employeeId }),
    });

    const responseText = await res.text();
    console.log("📥 Raw forgot password response:", responseText);

    let data;
    try {
      data = JSON.parse(responseText);
      console.log("📥 Parsed forgot password response:", data);
    } catch (e) {
      console.error("❌ Failed to parse JSON:", responseText.substring(0, 200));
      alert("Server returned invalid response");
      setLoading(false);
      return;
    }

    if (data.status === true || data.status === "otp") {
      // For forgot password, we want to send OTP
      // First, call send-otp endpoint
      console.log("✅ Forgot password request successful, sending OTP...");
      
      const otpRes = await fetch("http://127.0.0.1:8000/send-otp/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          empid: employeeId,
          source: 'forgot-password'
        }),
      });
      
      const otpData = await otpRes.json();
      console.log("📥 OTP send response:", otpData);
      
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
        alert(otpData.message || "Failed to send OTP");
      }
    } else {
      alert(data.message || "Failed to process request");
    }
  } catch (err) {
    console.error("❌ Forgot password error:", err);
    alert("Server error. Please try again.");
  } finally {
    setLoading(false);
  }
};

  const handleSubmit = async (e) => {
  e.preventDefault();
  
  const employeeId = empId.join("");

  if (employeeId.length < 4 || !password) {
    alert("Please fill all fields");
    return;
  }

  setLoading(true);

  try {
    console.log("📤 Sending login request for employee ID:", employeeId);
    console.log("🔗 URL:", "http://127.0.0.1:8000/login/");
    
    const res = await fetch("http://127.0.0.1:8000/login/", {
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

    console.log("📥 Response status:", res.status);
    console.log("📥 Response headers:", Object.fromEntries([...res.headers]));

    // Get response as text first for debugging
    const responseText = await res.text();
    console.log("📥 Raw response text:", responseText);

    // Try to parse as JSON
    let data;
    try {
      data = JSON.parse(responseText);
      console.log("📥 Parsed JSON response:", data);
    } catch (e) {
      console.error("❌ Failed to parse JSON. Response is not valid JSON:", responseText.substring(0, 200));
      alert("Server returned invalid response. Check Django console for errors.");
      setLoading(false);
      return;
    }

    // Check if this is a first-time login (OTP flow)
    // The backend returns { "status": "otp", ... } for first-time login
    if (data.status === "otp") {
      console.log("✅ OTP flow triggered for first-time login");
      console.log("📧 Email:", data.email);
      console.log("👤 Name:", data.empname);
      
      navigate("/otp", { 
        state: { 
          empid: data.empid || employeeId, 
          email: data.email,
          empname: data.empname,
          source: 'first-login'
        } 
      });
    }
    // Check for successful login (status is true boolean)
    else if (data.status === true) {
      console.log("✅ Login successful!");
      console.log("👤 Role:", data.role);
      console.log("👤 Name:", data.empname);
      
      // Store in localStorage
      localStorage.setItem('empid', employeeId);
      localStorage.setItem('role', data.role);
      localStorage.setItem('username', data.empname || employeeId);
      localStorage.setItem('email', data.email || '');
      
      // Navigate to appropriate dashboard
      const role = data.role.toLowerCase().trim();
      const dashboardPath = `/${role}-dashboard`;
      
      console.log("🚀 Navigating to:", dashboardPath);
      navigate(dashboardPath);
    }
    // Handle other status formats (like { "status": true } vs { "status": "true" })
    else if (data.status === "true" || data.status === "True") {
      console.log("✅ Login successful (string status)");
      
      localStorage.setItem('empid', employeeId);
      localStorage.setItem('role', data.role);
      localStorage.setItem('username', data.empname || employeeId);
      localStorage.setItem('email', data.email || '');
      
      const role = data.role.toLowerCase().trim();
      navigate(`/${role}-dashboard`);
    }
    // Handle case where status is not present but we have role
    else if (data.role && !data.status === false) {
      console.log("✅ Login successful (role present, assuming success)");
      
      localStorage.setItem('empid', employeeId);
      localStorage.setItem('role', data.role);
      localStorage.setItem('username', data.empname || employeeId);
      
      navigate(`/${data.role.toLowerCase()}-dashboard`);
    }
    else {
      console.error("❌ Login failed:", data);
      alert(data.message || "Login failed. Please check your credentials.");
    }
  } catch (error) {
    console.error("❌ Login error details:", {
      message: error.message,
      stack: error.stack
    });
    
    if (error.message.includes('Failed to fetch')) {
      alert("Cannot connect to server. Please ensure the backend server is running on http://127.0.0.1:8000");
    } else {
      alert("Server error. Please try again.");
    }
  } finally {
    setLoading(false);
  }
};

  return (
    <div className="login-container">
      <div className="login-form">
        <div className="login-card">
          {/* LEFT */}
          <div className="login-left">
            <img src={College} alt="college" />
            <h2>Gate Pass App</h2>
          </div>

          {/* RIGHT */}
          <div className="login-right">
            <h1>Welcome</h1>
            <p>Please login to your account</p>

            <form onSubmit={handleSubmit}>
              <h3>Employee ID</h3>
              <br />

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
                    // Add title for first box to indicate it accepts letters
                    title={index === 0 ? "Enter a letter or number" : "Enter a number"}
                    // Optional: Different styling for first box
                    className={index === 0 ? "first-box" : ""}
                  />
                ))}
              </div>

              <input
                type="password"
                placeholder="Password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={loading}
              />

              <div className="forgot-password">
                <span
                  style={{ cursor: "pointer", color: "#4338ca" }}
                  onClick={loading ? undefined : handleForgot}
                  className={loading ? "disabled-link" : ""}
                >
                  Forgot Password?
                </span>
              </div>

              <button type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <span className="spinner"></span>
                    Logging in...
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