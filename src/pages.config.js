/**
 * pages.config.js - Page routing configuration
 *
 * PAGES: páginas registradas como rutas en la app.
 */

import BookDoctor from './pages/BookDoctor';
import AdminConfig from './pages/AdminConfig';
import AdminContracts from './pages/AdminContracts';
import AdminDoctors from './pages/AdminDoctors';
import AdminPanel from './pages/AdminPanel';
import AdmissionRequests from './pages/AdmissionRequests';
import AdmissionReview from './pages/AdmissionReview';
import CertificateUpload from './pages/CertificateUpload';
import Chat from './pages/Chat';
import Dispensaries from './pages/Dispensaries';
import DispensaryDetail from './pages/DispensaryDetail';
import DispensaryOrders from './pages/DispensaryOrders';
import DoctorDashboard from './pages/DoctorDashboard';
import DoctorProfile from './pages/DoctorProfile';
import Doctors from './pages/Doctors';
import Buzon from './pages/Buzon';
import Home from './pages/Home';
import Logout from './pages/Logout';
import MyAdmission from './pages/MyAdmission';
import MyCertificates from './pages/MyCertificates';
import MyOrders from './pages/MyOrders';
import MyRequests from './pages/MyRequests';
import Onboarding from './pages/Onboarding';
import PatientDocumentos from './pages/PatientDocumentos';
import Profile from './pages/Profile';
import RequestReprocann from './pages/RequestReprocann';
import Rewards from './pages/Rewards';
import Transactions from './pages/Transactions';
import VerifyCertificate from './pages/VerifyCertificate';
import __Layout from './Layout.jsx';


export const PAGES = {
    "BookDoctor": BookDoctor,
    "AdminConfig": AdminConfig,
    "AdminContracts": AdminContracts,
    "AdminDoctors": AdminDoctors,
    "AdminPanel": AdminPanel,
    "AdmissionRequests": AdmissionRequests,
    "AdmissionReview": AdmissionReview,
    "CertificateUpload": CertificateUpload,
    "Chat": Chat,
    "Dispensaries": Dispensaries,
    "DispensaryDetail": DispensaryDetail,
    "DispensaryOrders": DispensaryOrders,
    "DoctorDashboard": DoctorDashboard,
    "DoctorProfile": DoctorProfile,
    "Doctors": Doctors,
    "Buzon": Buzon,
    "Home": Home,
    "Logout": Logout,
    "MyAdmission": MyAdmission,
    "MyCertificates": MyCertificates,
    "MyOrders": MyOrders,
    "MyRequests": MyRequests,
    "Onboarding": Onboarding,
    "PatientDocumentos": PatientDocumentos,
    "Profile": Profile,
    "RequestReprocann": RequestReprocann,
    "Rewards": Rewards,
    "Transactions": Transactions,
    "VerifyCertificate": VerifyCertificate,
}

export const pagesConfig = {
    mainPage: "Home",
    Pages: PAGES,
    Layout: __Layout,
};