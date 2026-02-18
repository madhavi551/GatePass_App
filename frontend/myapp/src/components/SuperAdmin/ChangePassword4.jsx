import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "../SuperAdmin/ChangePassword4.css";

export default function ChangePassword1() {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const { state } = useLocation();
  const navigate = useNavigate();

  // Use refs for performance (no re-renders)
  const previousPasswordRef = useRef("");
  const empidRef = useRef(state?.empid || "");
  const abortControllerRef = useRef(null);

  // Simple validation states
  const [validations, setValidations] = useState({
    length: false,
    notUserId: false,
    notPrevious: true,
    hasLetters: false,
    hasNumbers: false,
  });

  const [passwordStrength, setPasswordStrength] = useState({
    level: "weak",
    score: 0
  });

  const [passwordsMatch, setPasswordsMatch] = useState(false);

  // Fast fetch previous password on mount
  useEffect(() => {
    if (!state?.empid) {
      navigate("/superAdmin-dashboard");
      return;
    }
    
    empidRef.current = state.empid;
    console.log("🆔 EmpID for password change:", empidRef.current);
    
    // Silent fetch - don't block UI
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);
    
    fetch("http://127.0.0.1:8000/get-previous-password/", {
      method: "POST",
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ empid: state.empid }),
      signal: controller.signal
    })
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(data => {
        console.log("📋 Previous password response:", data);
        if (data.status) {
          previousPasswordRef.current = data.previous_password || "";
          console.log("🔐 Previous password cached:", previousPasswordRef.current ? "***" : "None");
        }
      })
      .catch((err) => {
        console.warn("⚠️ Could not fetch previous password:", err.message);
      })
      .finally(() => clearTimeout(timeoutId));
  }, [state, navigate]);

  // Instant validation on password change
  useEffect(() => {
    if (!newPassword) {
      setValidations({
        length: false,
        notUserId: false,
        notPrevious: true,
        hasLetters: false,
        hasNumbers: false,
      });
      setPasswordStrength({ level: "weak", score: 0 });
      return;
    }

    const isPrevious = newPassword === previousPasswordRef.current;
    
    const validationsObj = {
      length: newPassword.length >= 6,
      notUserId: newPassword !== empidRef.current,
      notPrevious: !isPrevious,
      hasLetters: /[a-zA-Z]/.test(newPassword),
      hasNumbers: /\d/.test(newPassword),
    };

    setValidations(validationsObj);

    // Fast strength calculation
    let score = 0;
    if (validationsObj.length) score++;
    if (validationsObj.hasLetters) score++;
    if (validationsObj.hasNumbers) score++;
    if (newPassword.length >= 8) score++;
    if (newPassword.length >= 12) score++;
    if (validationsObj.notPrevious) score++;

    let level = "weak";
    if (score >= 5) level = "strong";
    else if (score >= 4) level = "good";
    else if (score >= 2) level = "fair";

    setPasswordStrength({ level, score });
  }, [newPassword]);

  // Instant match check
  useEffect(() => {
    setPasswordsMatch(newPassword === confirmPassword);
  }, [newPassword, confirmPassword]);

  // Fast requirement check
  const allRequirementsMet = useMemo(() => {
    return (
      validations.length &&
      validations.notUserId &&
      validations.notPrevious &&
      (validations.hasLetters || validations.hasNumbers) &&
      passwordsMatch
    );
  }, [validations, passwordsMatch]);

  // Lightning-fast submit - UPDATED TO HANDLE SESSION EXPIRATION
  // Lightning-fast submit
// Lightning-fast submit with improved error handling
const handleSubmit = async (e) => {
  e.preventDefault();
  
  // Clear messages instantly
  setError("");
  setSuccess("");
  
  // Ultra-fast validation
  if (!newPassword || !confirmPassword) {
    setError("Please fill in all fields");
    return;
  }
  
  if (newPassword !== confirmPassword) {
    setError("Passwords do not match");
    return;
  }
  
  if (newPassword.length < 6) {
    setError("Password must be at least 6 characters");
    return;
  }
  
  if (newPassword === empidRef.current) {
    setError("Password cannot be the same as Employee ID");
    return;
  }
  
  // Check if same as previous password
  if (newPassword === previousPasswordRef.current) {
    setError("New password cannot be the same as your current password");
    return;
  }
  
  setLoading(true);
  
  // Cancel any previous request
  if (abortControllerRef.current) {
    abortControllerRef.current.abort();
  }
  
  const controller = new AbortController();
  abortControllerRef.current = controller;
  
  try {
    const timeoutId = setTimeout(() => controller.abort(), 8000); // Increased timeout
    
    const startTime = performance.now();
    
    console.log("🚀 Sending password update request...");
    console.log("📤 EmpID:", empidRef.current);
    console.log("🔑 New password length:", newPassword.length);
    
    const requestBody = {
      empid: empidRef.current,
      new_password: newPassword,
      confirm_password: confirmPassword,
    };
    
    console.log("📦 Request body:", requestBody);
    
    // IMPORTANT: Include CSRF token if your Django backend requires it
    const csrftoken = getCookie('csrftoken'); // You'll need to implement this function
    
    const response = await fetch("http://127.0.0.1:8000/update-password-from-dashboard/", {
      method: "POST",
      headers: { 
        'Content-Type': 'application/json',
        // Uncomment if CSRF is required
        // 'X-CSRFToken': csrftoken
      },
      credentials: 'include', // Important for cookies/session authentication
      body: JSON.stringify(requestBody),
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);
    
    const endTime = performance.now();
    console.log(`⚡ Password update request took ${Math.round(endTime - startTime)}ms`);
    console.log("📥 Response status:", response.status);
    console.log("📥 Response headers:", [...response.headers.entries()]);
    
    // Check content type to determine how to parse
    const contentType = response.headers.get('content-type');
    
    if (contentType && contentType.includes('application/json')) {
      // It's JSON, parse it
      const data = await response.json();
      console.log("📦 Parsed response data:", data);
      
      if (response.ok && data.status) {
        // Update cache
        previousPasswordRef.current = newPassword;
        
        setSuccess("Password updated successfully!");
        
        // Clear form instantly
        setNewPassword("");
        setConfirmPassword("");
        
        // Show success message for 2 seconds before redirect
        setTimeout(() => navigate("/superAdmin-dashboard"), 2000);
      } else {
        setError(data.message || data.error || "Update failed");
      }
    } else {
      // It's HTML or text - server error
      const textResponse = await response.text();
      console.error("❌ Non-JSON response received:", textResponse.substring(0, 500));
      
      // Try to extract error message from HTML if possible
      let errorMessage = "Server error occurred";
      
      if (response.status === 404) {
        errorMessage = "API endpoint not found. Please check the URL.";
      } else if (response.status === 403) {
        errorMessage = "Access forbidden. Please check authentication.";
      } else if (response.status === 500) {
        errorMessage = "Internal server error. Please check Django logs.";
      } else if (response.status === 400) {
        errorMessage = "Bad request. Please check your input.";
      }
      
      setError(`${errorMessage} (Status: ${response.status})`);
    }
  } catch (err) {
    console.error("❌ Submit error:", err);
    if (err.name === 'AbortError') {
      setError("Request timed out. Please try again.");
    } else if (err instanceof TypeError && err.message === 'Failed to fetch') {
      setError("Network error. Please check if the server is running.");
    } else {
      setError(err.message || "Network error. Please check connection.");
    }
  } finally {
    setLoading(false);
  }
};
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

  // Fast handlers
  const handleCancel = () => navigate("/superAdmin-dashboard");
  
  const toggleNewPasswordVisibility = () => setShowNewPassword(p => !p);
  const toggleConfirmPasswordVisibility = () => setShowConfirmPassword(p => !p);
  
  const handleNewPasswordChange = (e) => {
    const value = e.target.value;
    setNewPassword(value);
    if (error || success) {
      setError("");
      setSuccess("");
    }
  };
  
  const handleConfirmPasswordChange = (e) => {
    const value = e.target.value;
    setConfirmPassword(value);
    if (error || success) {
      setError("");
      setSuccess("");
    }
  };

  return (
    <div className="change-password-container">
      <div className="change-password-card">
        <div className="header-section">
          <div className="icon-wrapper">
            <span className="lock-icon">🔐</span>
          </div>
          <h1>Change Password</h1>
          <p className="subtitle">Secure your account with a new password</p>
        </div>
        
        {/* Error Message */}
        {error && (
          <div className="alert-message error">
            <div className="alert-icon">⚠️</div>
            <div className="alert-content">
              <strong>Error</strong>
              <p>{error}</p>
            </div>
          </div>
        )}
        
        {/* Success Message */}
        {success && (
          <div className="alert-message success">
            <div className="alert-icon">✅</div>
            <div className="alert-content">
              <strong>Success</strong>
              <p>{success}</p>
            </div>
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="password-form">
          {/* New Password */}
          <div className="form-group">
            <label className="form-label">
              New Password
              <span className="required">*</span>
            </label>
            <div className="input-wrapper">
              <input
                type={showNewPassword ? "text" : "password"}
                value={newPassword}
                onChange={handleNewPasswordChange}
                placeholder="Enter new password"
                disabled={loading || !!success}
                required
                className={`form-input ${
                  newPassword && validations.length && validations.notPrevious ? 'valid' : 
                  newPassword && !validations.notPrevious ? 'invalid' : ''
                }`}
                autoFocus
              />
              <button
                type="button"
                className="password-toggle"
                onClick={toggleNewPasswordVisibility}
                disabled={loading || !!success}
                aria-label={showNewPassword ? "Hide password" : "Show password"}
              >
                <span className="eye-icon">
                  {showNewPassword ? "👁️" : "👁️‍🗨️"}
                </span>
              </button>
            </div>
            <div className="input-footer">
              <span className={`char-count ${validations.length ? 'valid' : 'invalid'}`}>
                {newPassword.length}/6 characters
              </span>
              {newPassword && !validations.notPrevious && (
                <span className="warning-text">
                  <span className="warning-icon">⚠️</span>
                  This password has been used before
                </span>
              )}
            </div>
          </div>
          
          {/* Confirm Password */}
          <div className="form-group">
            <label className="form-label">
              Confirm Password
              <span className="required">*</span>
            </label>
            <div className="input-wrapper">
              <input
                type={showConfirmPassword ? "text" : "password"}
                value={confirmPassword}
                onChange={handleConfirmPasswordChange}
                placeholder="Confirm your password"
                disabled={loading || !!success}
                required
                className={`form-input ${
                  passwordsMatch && confirmPassword ? 'valid' : 
                  confirmPassword && !passwordsMatch ? 'invalid' : ''
                }`}
              />
              <button
                type="button"
                className="password-toggle"
                onClick={toggleConfirmPasswordVisibility}
                disabled={loading || !!success}
                aria-label={showConfirmPassword ? "Hide password" : "Show password"}
              >
                <span className="eye-icon">
                  {showConfirmPassword ? "👁️" : "👁️‍🗨️"}
                </span>
              </button>
            </div>
            <div className="input-footer">
              <span className={`match-status ${passwordsMatch ? 'valid' : 'invalid'}`}>
                {passwordsMatch ? (
                  <>
                    <span className="status-icon">✓</span>
                    Passwords match
                  </>
                ) : (
                  <>
                    <span className="status-icon">✗</span>
                    Passwords don't match
                  </>
                )}
              </span>
            </div>
          </div>
          
          {/* Password Strength */}
          {newPassword && validations.length && validations.notPrevious && (
            <div className="strength-section">
              <div className="strength-header">
                <span className="strength-label">Password Strength</span>
                <span className={`strength-badge ${passwordStrength.level}`}>
                  {passwordStrength.level.toUpperCase()}
                </span>
              </div>
              <div className="strength-meter">
                <div className={`strength-fill ${passwordStrength.level}`} 
                     style={{ width: passwordStrength.score * 15 + '%' }} />
              </div>
            </div>
          )}
          
          {/* Requirements */}
          <div className="requirements-section">
            <h3 className="requirements-title">Password Requirements</h3>
            <div className="requirements-grid">
              <div className={`requirement ${validations.length ? 'met' : 'unmet'}`}>
                <div className="requirement-check">
                  {validations.length ? '✓' : '✗'}
                </div>
                <span className="requirement-text">Minimum 6 characters</span>
              </div>
              
              <div className={`requirement ${validations.notUserId ? 'met' : 'unmet'}`}>
                <div className="requirement-check">
                  {validations.notUserId ? '✓' : '✗'}
                </div>
                <span className="requirement-text">Different from Employee ID</span>
              </div>
              
              <div className={`requirement ${validations.notPrevious ? 'met' : 'unmet'}`}>
                <div className="requirement-check">
                  {validations.notPrevious ? '✓' : '✗'}
                </div>
                <span className="requirement-text">Not a previous password</span>
              </div>
              
              <div className={`requirement ${(validations.hasLetters || validations.hasNumbers) ? 'met' : 'unmet'}`}>
                <div className="requirement-check">
                  {(validations.hasLetters || validations.hasNumbers) ? '✓' : '✗'}
                </div>
                <span className="requirement-text">Contains letters or numbers</span>
              </div>
            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="action-buttons">
            <button 
              type="submit" 
              className="btn-primary"
              disabled={loading || !!success || !allRequirementsMet}
            >
              {loading ? (
                <>
                  <span className="spinner"></span>
                  Updating Password...
                </>
              ) : success ? (
                <>
                  <span className="check-icon">✓</span>
                  Password Updated
                </>
              ) : (
                "Change Password"
              )}
            </button>
            
            <button 
              type="button"
              className="btn-secondary"
              onClick={handleCancel}
              disabled={loading}
            >
              Cancel
            </button>
          </div>
          
          {/* Success Redirect */}
          {success && (
            <div className="redirect-notice">
              <div className="redirect-content">
                <span className="redirect-icon">⏳</span>
                <p>Redirecting to dashboard...</p>
              </div>
              <div className="redirect-progress"></div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}