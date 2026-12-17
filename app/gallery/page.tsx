import Folders from "@/components/Folders";
import { folderCases } from "@/lib/folders";

export const metadata = { title: "Gallery · Holdover" };

export default function GalleryPage() {
  return (
    <div className="wrap section first">
      <nav className="crumbs meta" aria-label="Breadcrumb"><a href="/">Home</a> / Gallery</nav>
      <div className="sec-head"><h1 className="h1-case">Gallery</h1></div>
      <p className="muted measure">Six protocols. Five were scored against hand labels, and Safe was a live run on a protocol Holdover had never seen. Tap a folder to open it, then tap a run for every finding and its evidence.</p>
      <Folders cases={folderCases()} />
    </div>
  );
}
