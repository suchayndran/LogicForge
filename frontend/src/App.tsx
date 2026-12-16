import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Designer from "./pages/Designer";
import Placeholder from "./pages/Placeholder";
import { NAV_ITEMS } from "./nav";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="/designer" element={<Designer />} />
        {NAV_ITEMS.filter((n) => n.path !== "/" && !n.ready).map((n) => (
          <Route key={n.path} path={n.path} element={<Placeholder />} />
        ))}
        <Route path="*" element={<Placeholder />} />
      </Route>
    </Routes>
  );
}
