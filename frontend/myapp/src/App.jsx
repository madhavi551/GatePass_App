import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Login from './components/Login/login';
import Otp from "./components/Login/Otp";
import Otp1 from "./components/Admin/Otp1";
import Otp2 from "./components/Faculty/Otp2";
import Otp3 from "./components/Hod/Otp3";
import Otp4 from "./components/SuperAdmin/Otp4";
import Otp5 from "./components/Principal/Otp5";
import ChangePassword from './components/Login/Changepassword';
import ChangePassword1 from './components/Admin/ChangePassword1';
import ChangePassword2 from './components/Faculty/ChangePassword2';
import ChangePassword3 from './components/Hod/ChangePassword3';
import ChangePassword4 from './components/SuperAdmin/ChangePassword4';
import ChangePassword5 from './components/Principal/ChangePassword5';
import Faculty from './components/Faculty/Faculty';
import SuperAdmin from './components/SuperAdmin/SuperAdmin';
import Security from './components/Security/Security';
import Hod from './components/Hod/Hod';
import Office from './components/Office/Office';
import Admin from './components/Admin/Admin';
import Principal from './components/Principal/Principal';
import CreateUser from './components/Admin/CreateUser';
import CreateUserOne from './components/Principal/CreateUser1';
import CreateUserTwo from './components/SuperAdmin/CreateUser2';
import Department from './components/Admin/Department';
import DepartmentOne from "./components/SuperAdmin/Department1";
import DepartmentTwo from "./components/Principal/Department2";
import Request from "./components/Admin/RequestForm";
import RequestForm2 from "./components/Principal/request";
import RequestForm3 from "./components/Faculty/requestForm3";
import RequestForm4 from "./components/Hod/RequestForm4";
import Notification from "./components/Hod/Notification";
import Notification1 from "./components/Principal/Notification1";
import So from './components/Security/sotp';
import Sc from './components/Security/sChangePassword';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/otp" element={<Otp/>} />
        <Route path="/otp1" element={<Otp1/>} />
        <Route path="/otp2" element={<Otp2/>} />
        <Route path="/otp3" element={<Otp3/>} />
        <Route path="/otp4" element={<Otp4/>} />
        <Route path="/otp5" element={<Otp5/>} />
        <Route path="/change-password" element={<ChangePassword />} />
        <Route path="/change-password1" element={<ChangePassword1 />} />
        <Route path="/change-password2" element={<ChangePassword2 />} />
        <Route path="/change-password3" element={<ChangePassword3 />} />
        <Route path="/change-password4" element={<ChangePassword4 />} />
        <Route path="/change-password5" element={<ChangePassword5 />} />
        <Route path="/faculty-dashboard" element={<Faculty />} />
       <Route path="/superAdmin-dashboard" element={<SuperAdmin />} />
       <Route path="/security-dashboard" element={<Security />} />
       <Route path="/hod-dashboard" element={<Hod />} />
       <Route path="/office-dashboard" element={<Office />} />
       <Route path="/admin-dashboard" element={<Admin />} />
       <Route path="/principal-dashboard" element={<Principal />} />
       <Route path="/create-user" element={<CreateUser/>}/>
       <Route path="/create-user1" element={<CreateUserOne/>}/>
       <Route path="/create-user2" element={<CreateUserTwo/>}/>
       <Route path="/department" element={<Department />} />
       <Route path="/department-one" element={<DepartmentOne />} />
       <Route path="/department-two" element={<DepartmentTwo />} />
       <Route path="/request" element={<Request/>}/>
      <Route path="/request-two" element={<RequestForm2/>}/>
      <Route path="/request-three" element={<RequestForm3/>}/>
      <Route path="/request-four" element={<RequestForm4/>}/>
      <Route path="/notifications" element={<Notification/>}/>
      <Route path="/notifications1" element={<Notification1/>}/>
        <Route path="/schange-password" element={<Sc />} />
        <Route path="/sotp" element={<So />} />
      

      </Routes>
    </Router>
  );
}

export default App;
