/* Har mode ka common dibba. Upar ka "← All game modes" link hata diya gaya hai
   (har mode ka apna theme/header hai, wapas jaane ka button alag se banega).
   showBack / onBack props abhi bhi le leta hai taaki index.jsx ya koi aur jagah toote nahi, par use nahi karta. */
export default function ModeShell({ className = "", children }) {
  return <div className={`pl-mode-shell${className ? ` ${className}` : ""}`}>{children}</div>;
}
