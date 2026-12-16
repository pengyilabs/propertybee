import TopBar from './TopBar.jsx';
import './AppShell.css';

// Top navigation + full-width content. Pages own their headers and toolbars;
// this wrapper only supplies the persistent bar and the height maths.
export default function AppShell({ children }) {
  return (
    <div className="app-top">
      <TopBar />
      <div className="app-top-body">{children}</div>
    </div>
  );
}
