import { GeistSans } from 'geist/font/sans';
import Sidebar from '../components/Sidebar';
import Frame from '../components/Frame';
import './globals.css';

export const metadata = {
  title: { default: 'Retail Data Agent', template: '%s · Retail Data Agent' },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body>
        <div style={{ minHeight: "100vh", display: "flex", background: "#ffffff", color: "#1f1611", fontFamily: "var(--font-geist-sans),Inter,sans-serif", fontSize: "12.5px" }}>
          <Sidebar />
          <Frame>{children}</Frame>
        </div>
      </body>
    </html>
  );
}
