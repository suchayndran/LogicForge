import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import Placeholder from "./pages/Placeholder";
import { NAV_ITEMS } from "./nav";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        {NAV_ITEMS.filter((n) => n.path !== "/").map((n) => (
          <Route key={n.path} path={n.path} element={<Placeholder />} />
        ))}
        <Route path="*" element={<Placeholder />} />
      </Route>
    </Routes>
  );
}
