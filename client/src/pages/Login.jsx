import { useState } from "react";
import ManagedLogin from "../components/family/ManagedLogin";
import { useTranslation } from "react-i18next";
import { signInWithGoogle } from "../firebase/auth";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FaEnvelope, FaLock, FaUser, FaKey } from "react-icons/fa";
import { useAuth } from "../context/AuthContext";
import EntryShell, { GoogleButton, EntryError, EntryDivider, EntryField, PasswordField } from "../components/Entry/EntryShell";
import { sfx, haptic } from "../utils/sounds";
import { nextFrom } from "../utils/returnTo";
import e from "../components/Entry/Entry.module.css";

const OFFLINE = /failed to fetch|networkerror|load failed|network request failed/i;

// Student sign in: Google, or a class code with a picture password (ManagedLogin). That is all a
// child sees. An account made with an email and password still opens: a small link at the bottom
// shows that form (`withEmail`), with "create an account" and "forgot password".
// Email + password never signs in until a 6-digit code sent to the address is
// typed back (SEC-001): sign-up, and sign-in to an account whose address was
// never confirmed, both go on to the "code" step. "Forgot password?" sends a
// code too, then asks for the code and a new password ("reset").
const Login = () => {
  const [isSignup, setIsSignup] = useState(false);
  const [withEmail, setWithEmail] = useState(false);
  const [step, setStep] = useState("form"); // form | code | forgot | reset
  const { search } = useLocation();
  // Young learners: code + picture password. ?classcode=1 (the link and QR on a printed login
  // card, which carry no code) opens it straight away.
  const [classCode, setClassCode] = useState(() => new URLSearchParams(search).get("classcode") === "1");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  // Sent here from a page that needs a sign-in (?next=/module/read/english): back there afterwards.
  const next = nextFrom(search);
  const { loginManual, registerManual, verifyCode, requestReset, resetPassword } = useAuth();
  const { t } = useTranslation();

  const showError = (err) => {
    const msg = err?.message || "";
    setError(OFFLINE.test(msg) ? t("login.networkError") : msg || t("login.errorDefault"));
  };
  const enter = () => {
    sfx.enter();
    haptic("success");
    navigate(next || "/home");
  };
  const run = async (work) => {
    setError("");
    setNote("");
    setLoading(true);
    try {
      await work();
    } catch (err) {
      if (err?.verify) {
        setCode("");
        setStep("code");
      } else showError(err);
    } finally {
      setLoading(false);
    }
  };
  const goTo = (next) => {
    setError("");
    setNote("");
    setCode("");
    setStep(next);
  };

  const handleSubmit = (ev) => {
    ev.preventDefault();
    run(async () => {
      if (isSignup) {
        await registerManual(name, email, password);
        setCode("");
        setStep("code");
      } else {
        await loginManual(email, password);
        enter();
      }
    });
  };

  const handleCode = (ev) => {
    ev.preventDefault();
    run(async () => {
      await verifyCode(email, code);
      enter();
    });
  };

  // A new code for the step on screen: sign-up and sign-in ask again the same way.
  const resend = () => run(async () => {
    if (step === "reset") await requestReset(email);
    else if (isSignup) await registerManual(name, email, password);
    else await loginManual(email, password);
    setNote(t("entry.code.resent", "A new code is on its way. It can take a minute."));
  });

  const handleForgot = (ev) => {
    ev.preventDefault();
    run(async () => {
      await requestReset(email);
      setCode("");
      setPassword("");
      setStep("reset");
    });
  };

  const handleReset = (ev) => {
    ev.preventDefault();
    run(async () => {
      await resetPassword(email, code, password);
      enter();
    });
  };

  const handleGoogle = async () => {
    setError("");
    setLoading(true);
    try {
      await signInWithGoogle();
      sfx.enter();
      haptic("success");
      navigate(next || "/home");
    } catch (err) {
      const cancelled = [
        "auth/popup-closed-by-user",
        "auth/cancelled-popup-request",
      ];
      if (cancelled.includes(err.code)) {
        setError(t("login.googleCancelled"));
      } else if (err.code === "auth/popup-blocked") {
        setError(t("login.popupBlocked"));
      } else if (err.code === "auth/network-request-failed") {
        setError(t("login.networkError"));
      } else if (err.code === "auth/operation-not-allowed") {
        setError(t("login.operationNotAllowed"));
      } else if (err.code === "auth/not-configured") {
        setWithEmail(true); // the message says to use it
        setError(t("entry.errors.googleOffStudent", "Google sign-in isn't available right now. You can use your email and password instead."));
      } else {
        setError(t("login.errorDefault"));
      }
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setIsSignup((prev) => !prev);
    setError("");
  };

  const codeField = (
    <EntryField
      icon={FaKey}
      label={t("entry.code.label", "6-digit code")}
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]{6}"
      maxLength={6}
      value={code}
      onChange={(ev) => setCode(ev.target.value.replace(/\D/g, "").slice(0, 6))}
      required
      autoFocus
    />
  );
  const backButton = (
    <button className={e.link} onClick={() => { setIsSignup(false); goTo("form"); }} type="button" data-sound="tab">
      {t("entry.code.backToSignIn", "Back to sign in")}
    </button>
  );
  const resendButton = (
    <button className={e.link} onClick={resend} type="button" disabled={loading} data-sound="tab">
      {t("entry.code.resend", "Send a new code")}
    </button>
  );

  if (step !== "form") {
    const screens = {
      code: {
        title: t("entry.code.title", "Check your email"),
        subtitle: t("entry.code.subtitle", { email, defaultValue: "We sent a 6-digit code to {{email}}. Type it here." }),
        onSubmit: handleCode,
        fields: codeField,
        button: t("entry.code.confirm", "Confirm"),
        links: <>{resendButton}{backButton}</>,
      },
      forgot: {
        title: t("entry.code.forgotTitle", "Set a new password"),
        subtitle: t("entry.code.forgotSubtitle", "Type your email. We will send you a code."),
        onSubmit: handleForgot,
        fields: (
          <EntryField icon={FaEnvelope} label={t("login.emailPlaceholder", "Email address")} type="email" autoComplete="email"
            inputMode="email" value={email} onChange={(ev) => setEmail(ev.target.value)} required autoFocus />
        ),
        button: t("entry.code.send", "Send code"),
        links: backButton,
      },
      reset: {
        title: t("entry.code.forgotTitle", "Set a new password"),
        subtitle: t("entry.code.subtitle", { email, defaultValue: "We sent a 6-digit code to {{email}}. Type it here." }),
        onSubmit: handleReset,
        fields: (
          <>
            {codeField}
            <PasswordField icon={FaLock} label={t("entry.code.newPassword", "New password (at least 8 characters)")}
              autoComplete="new-password" minLength={8} value={password} onChange={(ev) => setPassword(ev.target.value)} required />
          </>
        ),
        button: t("entry.code.save", "Save and sign in"),
        links: <>{resendButton}{backButton}</>,
      },
    };
    const screen = screens[step];
    return (
      <EntryShell role="student" title={screen.title} subtitle={screen.subtitle} error={error}
        footer={<div className={e.footRow}>{screen.links}</div>}>
        <form onSubmit={screen.onSubmit} className={e.form}>
          {screen.fields}
          {note && <p role="status">{note}</p>}
          {error && <EntryError>{error}</EntryError>}
          <button type="submit" className={e.primary} disabled={loading} data-sound="none">
            {loading ? t("login.loading") : screen.button}
          </button>
        </form>
      </EntryShell>
    );
  }

  const openClassCode = () => { sfx.open(); setClassCode(true); };
  const showEmail = (on) => { setIsSignup(false); setError(""); setWithEmail(on); };
  const footer = (
    <>
      {withEmail && (
        <div className={e.footRow}>
          <span>{isSignup ? t("login.alreadyAccount") : t("entry.newHere", "New here?")}</span>
          <button className={e.link} onClick={switchMode} type="button" data-sound="tab">
            {isSignup ? t("login.signInBtn") : t("entry.student.create", "Create an account")}
          </button>
        </div>
      )}
      <div className={e.footRow}>
        <button className={e.link} onClick={() => showEmail(!withEmail)} type="button" data-sound="tab">
          {withEmail ? t("entry.code.backToSignIn", "Back to sign in") : t("entry.student.withEmail", "My account uses an email and password")}
        </button>
      </div>
      {/* Grown-ups sign in on their own page: each one a tap from here. (The Learnigo
          staff sign-in stays unlisted: staff know its address.) */}
      <nav className={`${e.footRow} ${e.grownUps}`} aria-label={t("roleSelect.play.grownUp", "I'm a grown-up")}>
        <span>{t("roleSelect.play.grownUp", "I'm a grown-up")}:</span>
        <Link to="/parent-login" className={e.link} data-sound="forward">{t("roleSelect.roles.parent", "Parent")}</Link>
        <span aria-hidden="true">·</span>
        <Link to="/teacher-login" className={e.link} data-sound="forward">{t("roleSelect.roles.teacher", "Teacher")}</Link>
        <span aria-hidden="true">·</span>
        <Link to="/admin-login" className={e.link} data-sound="forward">{t("roleSelect.roles.school", "School")}</Link>
      </nav>
    </>
  );

  return (
    <>
      <EntryShell
        role="student"
        welcome={isSignup ? t("entry.student.welcomeNew", "Hello, new explorer!") : t("entry.student.welcome", "Hello again, explorer!")}
        title={isSignup ? t("entry.student.signupTitle", "Create your student account") : t("entry.student.title", "Student sign in")}
        subtitle={isSignup ? t("login.createAccountSubtitle") : t("login.continueJourneySubtitle")}
        tip={isSignup
          ? t("entry.student.signupTip", "Ask a grown-up to help you make your account. It's free!")
          : t("entry.student.tip", "Got a class code from your teacher or a grown-up? Tap “I have a class code”.")}
        footer={footer}
        error={error}
      >
        <GoogleButton onClick={handleGoogle} disabled={loading}>
          {t("login.continueGoogle")}
        </GoogleButton>

        {!withEmail && (
          <button className={e.primary} onClick={openClassCode} type="button" data-sound="none">
            <FaKey aria-hidden="true" /> {t("login.classCode", { defaultValue: "I have a class code" })}
          </button>
        )}
        {!withEmail && error && <EntryError>{error}</EntryError>}

        {withEmail && <EntryDivider>{t("entry.orEmail", "or use your email")}</EntryDivider>}

        {withEmail && <form onSubmit={handleSubmit} className={e.form}>
          {isSignup && (
            <EntryField
              icon={FaUser}
              label={t("login.namePlaceholder", "Your name")}
              type="text"
              autoComplete="name"
              value={name}
              onChange={(ev) => setName(ev.target.value)}
              required
            />
          )}

          <EntryField
            icon={FaEnvelope}
            label={t("login.emailPlaceholder", "Email address")}
            type="email"
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(ev) => setEmail(ev.target.value)}
            required
          />

          <PasswordField
            icon={FaLock}
            label={isSignup ? t("entry.code.newPassword", "New password (at least 8 characters)") : t("login.passwordPlaceholder", "Password")}
            autoComplete={isSignup ? "new-password" : "current-password"}
            minLength={isSignup ? 8 : undefined}
            value={password}
            onChange={(ev) => setPassword(ev.target.value)}
            required
          />

          {!isSignup && (
            <button className={e.link} onClick={() => goTo("forgot")} type="button" data-sound="tab">
              {t("entry.code.forgot", "Forgot password?")}
            </button>
          )}

          {error && <EntryError>{error}</EntryError>}

          <button type="submit" className={e.primary} disabled={loading} data-sound="none">
            {loading
              ? t("login.loading")
              : isSignup
              ? t("login.createAccountBtn")
              : t("login.signInBtn")}
          </button>
        </form>}
      </EntryShell>
      {classCode && <ManagedLogin next={next} onClose={() => setClassCode(false)} />}
    </>
  );
};

export default Login;
