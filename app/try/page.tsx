import TryForm from "./TryForm";

export const metadata = { title: "Check a protocol · Holdover" };

export default function TryPage() {
  return (
    <div className="wrap section first try">
      <div className="sec-head">
        <span className="meta">Check a protocol</span>
        <h1 className="h1-case">Bring the audits. Holdover reads the deployed code.</h1>
        <p className="muted">
          Holdover fetches verified source from Sourcify, reads every audit and the code in one SubQ Savant request, re-checks each FIXED verdict in the holdover
          pass, and shows a ruling only with quotes a script found word for word.
        </p>
      </div>
      <TryForm />
    </div>
  );
}
