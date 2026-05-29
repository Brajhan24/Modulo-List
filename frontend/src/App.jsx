import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import ListEditor from './modules/list/pages/ListEditor.jsx';
import './App.css';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/list" element={<ListEditor />} />
        {/* Redirect root to /list for now, since it's the only active module */}
        <Route path="/" element={<Navigate to="/list" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
