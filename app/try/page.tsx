import TryForm from "./TryForm";

export const metadata = { title: "Try Holdover on your protocol" };

export default function TryPage() {
  return (
    <main>
      <p className="muted mono"><a href="/">Holdover</a> · Try it</p>
      <h1>Check a protocol</h1>
      <p className="lede">
        Give Holdover the deployed contract addresses and the audit reports. It fetches the verified source from Sourcify, reads every audit and the code
        in one SubQ Savant request, re-checks every FIXED verdict in the holdover pass, and shows each verdict only with quotes that a script found word for word.
      </p>
      <TryForm />
    </main>
  );
}
