import Link from "next/link";
import { BACKLINK_TYPES } from "@/lib/backlink-types";

const categories = [
  { type: "type_24", icon: "⌂", title: "Business Listings", description: "Submit business details and relevant local citations." },
  { type: "type_26", icon: "▦", title: "Directory Submission", description: "Add a website or brand to relevant directories." },
  { type: "type_08", icon: "▣", title: "Social Bookmarking", description: "Share useful pages with a clear, relevant description." },
  { type: "type_14", icon: "✎", title: "Article Submission", description: "Prepare an article with author and publishing details." },
  { type: "type_16", icon: "▤", title: "Blog Submission", description: "Submit blog content with its title and context." },
  { type: "type_17", icon: "◇", title: "Web 2.0 Submission", description: "Create structured content for publishing platforms." },
  { type: "type_32", icon: "▧", title: "PDF Submission", description: "Attach a compact PDF and describe the document." },
  { type: "type_36", icon: "▧", title: "Image Submission", description: "Add image title, alt text and attribution details." },
  { type: "type_37", icon: "▷", title: "Video Submission", description: "Submit video metadata and an optional preview file." },
  { type: "type_05", icon: "◎", title: "Forum Profile", description: "Record a forum profile and its public website field." },
  { type: "type_39", icon: "☷", title: "Forum Posting", description: "Provide a relevant discussion post and community details." },
  { type: "type_45", icon: "▤", title: "Classified Submission", description: "Create a classified listing with category and location." },
  { type: "type_20", icon: "?", title: "Q&A Submission", description: "Add a useful question and answer contribution." },
  { type: "type_13", icon: "▧", title: "Document Sharing", description: "Share a document with title and descriptive context." },
  { type: "type_15", icon: "✦", title: "Guest Post", description: "Prepare a guest article and author information." },
  { type: "type_22", icon: "▤", title: "Press Release", description: "Submit a release with its headline and summary." },
  { type: "type_23", icon: "⌁", title: "RSS / Content Syndication", description: "Organise syndicated content and its source details." },
  { type: "type_18", icon: "↳", title: "Comment Backlinks", description: "Record the discussion thread and a relevant comment." },
  { type: "type_49", icon: "⌘", title: "Resource Page", description: "Suggest a genuinely useful resource for a relevant page." },
  { type: "type_61", icon: "↗", title: "Link Insertion", description: "Explain the relevant page context for a link placement." },
  { type: "type_62", icon: "＋", title: "Other Backlink Types", description: "Choose a general submission type when no category fits." },
] as const;

export default function BacklinkCategoryHub() {
  const available = new Set(BACKLINK_TYPES.map(item => item.id));
  return <section className="backlink-category-hub" aria-labelledby="backlink-category-heading">
    <div className="backlink-category-head">
      <span className="backlink-category-eyebrow">INDEXINGO PUBLISHING STUDIO</span>
      <h2 id="backlink-category-heading">Create your backlinks <em>easily.</em></h2>
      <p>Choose a submission category to open its matching form, add relevant details and send it for review.</p>
    </div>
    <div className="backlink-category-grid">
      {categories.filter(item => available.has(item.type)).map(item => {
        const type = BACKLINK_TYPES.find(candidate => candidate.id === item.type);
        return <article className="backlink-category-card" key={item.type}>
          <span className="backlink-category-icon" aria-hidden="true">{item.icon}</span>
          <h3>{item.title}</h3>
          <p>{item.description}</p>
          <Link href={"/backlink-submit?type=" + item.type}>Create backlink <span aria-hidden="true">↗</span></Link>
          {type && <small>{type.maxWords.toLocaleString()} word limit</small>}
        </article>;
      })}
    </div>
  </section>;
}
