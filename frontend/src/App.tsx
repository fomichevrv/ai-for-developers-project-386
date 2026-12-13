import { Route, Routes } from "react-router";

import { AdminTypesPage } from "@/pages/admin-types";
import { BookingPage } from "@/pages/booking";
import { HomePage } from "@/pages/home";

function App() {
  return (
    <Routes>
      <Route element={<HomePage />} path="/" />
      <Route element={<BookingPage />} path="/booking" />
      <Route element={<AdminTypesPage />} path="/admin/types" />
    </Routes>
  );
}

export default App;
