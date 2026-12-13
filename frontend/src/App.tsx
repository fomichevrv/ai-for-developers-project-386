import { Route, Routes } from "react-router";

import { BookingPage } from "@/pages/booking";
import { HomePage } from "@/pages/home";

function App() {
  return (
    <Routes>
      <Route element={<HomePage />} path="/" />
      <Route element={<BookingPage />} path="/booking" />
    </Routes>
  );
}

export default App;
