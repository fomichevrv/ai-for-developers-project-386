import { Route, Routes } from "react-router";

import { AdminMeetingsPage } from "@/pages/admin-meetings";
import { AdminTypesPage } from "@/pages/admin-types";
import { BookingPage } from "@/pages/booking";
import { HomePage } from "@/pages/home";

function App() {
  return (
    <Routes>
      <Route element={<HomePage />} path="/" />
      <Route element={<BookingPage />} path="/booking" />
      <Route element={<AdminTypesPage />} path="/admin/types" />
      <Route element={<AdminMeetingsPage />} path="/admin/meetings" />
    </Routes>
  );
}

export default App;
