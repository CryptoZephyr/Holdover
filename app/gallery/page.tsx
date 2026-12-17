import Folders from "@/components/Folders";
import { folderCases } from "@/lib/folders";

export const metadata = { title: "Gallery · Holdover" };

export default function GalleryPage() {
  return (
    <div className="wrap section first">
      <nav className="crumbs meta" aria-label="Breadcrumb"><a href="/">Home</a> / Gallery</nav>
      <div className="sec-head"><h1 className="h1-case">Gallery</h1></div>
      <p className="muted measure">Five protocols, two saved runs each. Tap a folder to open it, then tap a run for every finding and its evidence.</p>
      <Folders cases={folderCases()} />
    </div>
  );
}
