export type BacklinkGroup =
  | "profile_account" | "social_media" | "content_based" | "business_directory"
  | "media_document" | "community_discussion" | "other";

export type BacklinkType = {
  id: string;
  label: string;
  group: BacklinkGroup;
  category: string;
  maxWords: number;
  contentLabel: string;
  contentRequired: boolean;
};

const groups: { id: BacklinkGroup; label: string }[] = [
  { id: "profile_account", label: "Profile & Account Backlinks" },
  { id: "social_media", label: "Social Media Backlinks" },
  { id: "content_based", label: "Content-Based Backlinks" },
  { id: "business_directory", label: "Business & Directory Backlinks" },
  { id: "media_document", label: "Media & Document Backlinks" },
  { id: "community_discussion", label: "Community & Discussion Backlinks" },
  { id: "other", label: "Other Backlink Types" },
];

const entries: [string, BacklinkGroup, number, string, boolean][] = [
  ["Profile Creation Backlinks","profile_account",250,"Profile description",false],
  ["User Profile Backlinks","profile_account",250,"Profile description",false],
  ["Author Profile Backlinks","profile_account",300,"Author bio",false],
  ["Business Profile Backlinks","profile_account",300,"Business description",false],
  ["Forum Profile Backlinks","profile_account",250,"Profile description",false],
  ["Social Profile Backlinks","profile_account",250,"Profile description",false],
  ["Company Profile Backlinks","profile_account",300,"Company description",false],
  ["Social Bookmarking Backlinks","social_media",300,"Submission description",true],
  ["Social Networking Backlinks","social_media",300,"Post or profile description",false],
  ["Social Sharing Backlinks","social_media",300,"Share description",false],
  ["Video Sharing Backlinks","social_media",300,"Video description",false],
  ["Image Sharing Backlinks","social_media",250,"Image description",false],
  ["Document Sharing Backlinks","social_media",300,"Document description",false],
  ["Article Submission Backlinks","content_based",1500,"Article content",true],
  ["Guest Post Backlinks","content_based",2000,"Guest post content",true],
  ["Blog Submission Backlinks","content_based",1500,"Blog post content",true],
  ["Web 2.0 Backlinks","content_based",1000,"Page or post content",true],
  ["Blog Comment Backlinks","content_based",150,"Comment",true],
  ["Forum Comment Backlinks","content_based",150,"Comment",true],
  ["Q&A Backlinks","content_based",300,"Answer or contribution",true],
  ["Question & Answer Backlinks","content_based",300,"Answer or contribution",true],
  ["Press Release Backlinks","content_based",1000,"Press release content",true],
  ["Content Syndication Backlinks","content_based",1200,"Syndicated content or summary",true],
  ["Business Listing Backlinks","business_directory",500,"Business description",true],
  ["Local Citation Backlinks","business_directory",300,"Business details or description",false],
  ["General Directory Submission","business_directory",300,"Directory description",true],
  ["Niche Directory Submission","business_directory",400,"Niche listing description",true],
  ["Company Directory Backlinks","business_directory",400,"Company description",true],
  ["Startup Directory Backlinks","business_directory",500,"Startup description",true],
  ["Product Directory Backlinks","business_directory",500,"Product description",true],
  ["Website Directory Backlinks","business_directory",300,"Website description",true],
  ["PDF Submission Backlinks","media_document",1000,"PDF description or summary",false],
  ["PPT Submission Backlinks","media_document",500,"Presentation description",false],
  ["DOC Submission Backlinks","media_document",1000,"Document description",false],
  ["Infographic Submission Backlinks","media_document",300,"Infographic description",false],
  ["Image Submission Backlinks","media_document",250,"Image description or alt text",false],
  ["Video Submission Backlinks","media_document",500,"Video description",false],
  ["Audio Submission Backlinks","media_document",300,"Audio description",false],
  ["Forum Submission Backlinks","community_discussion",500,"Discussion post",true],
  ["Community Profile Backlinks","community_discussion",250,"Community profile description",false],
  ["Discussion Board Backlinks","community_discussion",500,"Discussion post",true],
  ["Reddit Backlinks","community_discussion",500,"Relevant contribution",true],
  ["Quora Backlinks","community_discussion",500,"Answer",true],
  ["Wiki Backlinks","community_discussion",500,"Reference contribution",true],
  ["Classified Submission Backlinks","other",500,"Classified listing description",true],
  ["Event Submission Backlinks","other",500,"Event description",true],
  ["Job Posting Backlinks","other",700,"Job description",true],
  ["Coupon Submission Backlinks","other",300,"Offer or coupon description",true],
  ["Resource Page Backlinks","other",500,"Resource pitch or description",true],
  ["Link Roundup Backlinks","other",300,"Resource suggestion",true],
  ["Testimonial Backlinks","other",250,"Testimonial",true],
  ["Review Backlinks","other",500,"Review content",true],
  ["Scholarship Backlinks","other",700,"Scholarship description",true],
  ["Broken Link Building Backlinks","other",500,"Outreach message or replacement resource",true],
  ["Unlinked Brand Mention Backlinks","other",300,"Outreach note",true],
  ["Partner & Sponsor Backlinks","other",500,"Partnership or sponsorship description",true],
  ["Podcast Backlinks","other",300,"Episode description or show notes",false],
  ["Interview Backlinks","other",700,"Interview content or summary",false],
  ["Tool Listing Backlinks","other",500,"Tool description",true],
  ["Template & Resource Backlinks","other",500,"Template or resource description",true],
  ["Link Insertion Backlinks","other",500,"Link placement context",true],
  ["Other Backlink Types","other",500,"Submission description",false],
];

export const BACKLINK_GROUPS = groups;
export const BACKLINK_TYPES: BacklinkType[] = entries.map(([label, group, maxWords, contentLabel, contentRequired], index) => ({
  id: "type_" + String(index + 1).padStart(2, "0"),
  label, group,
  category: group === "content_based" ? "editorial_outreach"
    : group === "business_directory" || group === "profile_account" || group === "community_discussion" ? "directories_profiles_communities"
    : group === "social_media" || group === "media_document" ? "media_brand_relationships"
    : "placement_risk_based",
  maxWords, contentLabel, contentRequired,
}));

export function countWords(value: string): number {
  return value.trim() ? value.trim().split(/\s+/).length : 0;
}

// Indexingo member profiles are created with accounts, not as separate submissions.
// Keep type_01 reserved so historical IDs do not shift.
export const BACKLINK_SUBMISSION_TYPES = BACKLINK_TYPES.filter(item => item.id !== "type_01");

export function getBacklinkType(id: unknown): BacklinkType | undefined {
  return typeof id === "string" && id !== "type_01" ? BACKLINK_TYPES.find(item => item.id === id) : undefined;
}


export type BacklinkFieldDefinition = {
  key: string;
  label: string;
  placeholder: string;
  type?: "text" | "url" | "date" | "textarea";
  required?: boolean;
};

export type BacklinkFileKind = "pdf" | "presentation" | "document" | "image" | "video" | "audio" | null;

export type BacklinkFormConfig = {
  fields: BacklinkFieldDefinition[];
  fileKind: BacklinkFileKind;
  fileRequired: boolean;
  fileLabel: string;
  fileAccept: string;
  maxFileBytes: number;
};

export function getBacklinkFormConfig(type: BacklinkType): BacklinkFormConfig {
  const name = type.label.toLowerCase();
  let fields: BacklinkFieldDefinition[] = [];
  let fileKind: BacklinkFileKind = null;
  let fileLabel = "Supporting file";
  let fileAccept = ".pdf,.ppt,.pptx,.doc,.docx,image/jpeg,image/png,image/webp";
  let fileRequired = false;
  let maxFileBytes = 200 * 1024;

  if (/pdf/.test(name)) {
    fileKind = "pdf"; fileRequired = true; fileLabel = "PDF document"; fileAccept = ".pdf,application/pdf";
  } else if (/ppt|presentation/.test(name)) {
    fileKind = "presentation"; fileRequired = true; fileLabel = "PowerPoint presentation"; fileAccept = ".ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation";
  } else if (/doc submission/.test(name)) {
    fileKind = "document"; fileRequired = true; fileLabel = "Word document"; fileAccept = ".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  } else if (/image|infographic/.test(name)) {
    fileKind = "image"; fileRequired = true; fileLabel = "Image"; fileAccept = "image/jpeg,image/png,image/webp"; maxFileBytes = 100 * 1024;
  } else if (/video sharing|video submission/.test(name)) {
    fileKind = "video"; fileRequired = false; fileLabel = "Video (small preview file)"; fileAccept = "video/mp4,video/webm"; maxFileBytes = 200 * 1024;
  } else if (/audio submission/.test(name)) {
    fileKind = "audio"; fileRequired = false; fileLabel = "Audio (small preview file)"; fileAccept = "audio/mpeg,audio/mp4,audio/ogg,audio/wav"; maxFileBytes = 300 * 1024;
  }

  if (/business|local citation|directory|company directory|startup directory|product directory|website directory/.test(name)) {
    fields = [
      { key: "businessName", label: "Business / brand name", placeholder: "Public business name", required: true },
      { key: "businessCategory", label: "Business category", placeholder: "e.g. Digital marketing, Jewellery, Restaurant", required: true },
      { key: "businessWebsite", label: "Business website", placeholder: "https://example.com", type: "url" },
      { key: "businessLocation", label: "Business address / service area", placeholder: "City, State, Country" },
      { key: "publicPhone", label: "Public business phone (optional)", placeholder: "Only a number intended for public display" },
    ];
  } else if (/profile|account/.test(name)) {
    fields = [
      { key: "displayName", label: "Profile / display name", placeholder: "Name shown on the public profile", required: true },
      { key: "username", label: "Username", placeholder: "e.g. grey-seo (letters, numbers, dot, underscore or hyphen)", required: true },
      { key: "profileWebsite", label: "Website field on profile", placeholder: "https://example.com", type: "url" },
      { key: "profileBio", label: "Short profile bio", placeholder: "A short public bio", type: "textarea" },
    ];
  } else if (/image|infographic/.test(name)) {
    fields = [
      { key: "mediaTitle", label: "Image / infographic title", placeholder: "Short descriptive title", required: true },
      { key: "altText", label: "Alternative text (alt text)", placeholder: "Describe the image for accessibility and search", required: true },
      { key: "imageCaption", label: "Image caption", placeholder: "Optional caption" },
      { key: "imageCredit", label: "Image credit / source", placeholder: "Creator or licence attribution, if required" },
    ];
  } else if (/video|audio|document sharing|pdf submission|ppt submission|doc submission/.test(name)) {
    fields = [
      { key: "mediaTitle", label: "File / media title", placeholder: "Descriptive title", required: true },
      { key: "mediaDescription", label: "File / media description", placeholder: "Short description of the uploaded item", type: "textarea" },
      { key: "mediaTags", label: "Topics / tags", placeholder: "Relevant tags" },
    ];
  } else if (/article|guest post|blog submission|web 2.0|press release|content syndication/.test(name)) {
    fields = [
      { key: "contentTitle", label: "Article / post title", placeholder: "Enter the published content title", required: true },
      { key: "authorName", label: "Author name", placeholder: "Public author byline" },
      { key: "contentSummary", label: "Short summary", placeholder: "A short description of the content", type: "textarea" },
      { key: "contentTags", label: "Topics / tags", placeholder: "SEO, marketing, technology" },
    ];
  } else if (/q&a|question|quora/.test(name)) {
    fields = [
      { key: "question", label: "Question", placeholder: "Enter the question being answered", required: true },
      { key: "topic", label: "Topic / category", placeholder: "Question topic" },
    ];
  } else if (/comment|discussion|forum|reddit|wiki/.test(name)) {
    fields = [
      { key: "threadTitle", label: "Discussion / thread title", placeholder: "Title of the discussion" },
      { key: "communityName", label: "Community / forum", placeholder: "Name of the community or forum" },
    ];
  } else if (/social|bookmark|sharing|network/.test(name)) {
    fields = [
      { key: "postTitle", label: "Post / bookmark title", placeholder: "Title shown on the social platform", required: true },
      { key: "platformName", label: "Platform name", placeholder: "Name of the social platform" },
      { key: "postTags", label: "Tags / hashtags", placeholder: "Relevant topics or tags" },
    ];
  } else if (/classified/.test(name)) {
    fields = [
      { key: "listingTitle", label: "Classified title", placeholder: "Product or service title", required: true },
      { key: "listingCategory", label: "Listing category", placeholder: "Choose or enter a category", required: true },
      { key: "listingLocation", label: "Location", placeholder: "City, State, Country" },
      { key: "listingPrice", label: "Price (optional)", placeholder: "Price or leave blank" },
    ];
  } else if (/event/.test(name)) {
    fields = [
      { key: "eventTitle", label: "Event title", placeholder: "Public event name", required: true },
      { key: "eventDate", label: "Event date", placeholder: "", type: "date", required: true },
      { key: "eventLocation", label: "Event location", placeholder: "City or online" },
      { key: "registrationUrl", label: "Registration URL", placeholder: "https://example.com/register", type: "url" },
    ];
  } else if (/job posting/.test(name)) {
    fields = [
      { key: "jobTitle", label: "Job title", placeholder: "Role title", required: true },
      { key: "companyName", label: "Company name", placeholder: "Hiring organisation", required: true },
      { key: "jobLocation", label: "Job location", placeholder: "City / Remote" },
      { key: "applyUrl", label: "Application URL", placeholder: "https://example.com/apply", type: "url" },
    ];
  } else if (/testimonial|review/.test(name)) {
    fields = [
      { key: "reviewSubject", label: "Product / service being reviewed", placeholder: "Name of product or service", required: true },
      { key: "reviewerName", label: "Public display name", placeholder: "Name to display with the review" },
      { key: "rating", label: "Rating (optional)", placeholder: "e.g. 4/5" },
    ];
  } else if (/podcast|interview/.test(name)) {
    fields = [
      { key: "episodeTitle", label: "Episode / interview title", placeholder: "Public episode title", required: true },
      { key: "guestName", label: "Guest / host name", placeholder: "Public name" },
      { key: "showNotes", label: "Show notes / summary", placeholder: "Brief episode summary", type: "textarea" },
    ];
  } else if (/link insertion/.test(name)) {
    fields = [
      { key: "targetPageUrl", label: "Target page URL", placeholder: "https://publisher.com/relevant-page", type: "url", required: true },
      { key: "placementContext", label: "Proposed placement context", placeholder: "Explain where the link belongs and why it is relevant", type: "textarea", required: true },
      { key: "anchorText", label: "Suggested anchor text", placeholder: "Natural, descriptive anchor text" },
    ];
  } else if (/resource|link roundup|broken link|unlinked brand|partner|sponsor|tool listing|template/.test(name)) {
    fields = [
      { key: "resourceTitle", label: "Resource / tool title", placeholder: "Name of the resource", required: true },
      { key: "resourceCategory", label: "Topic / category", placeholder: "Relevant topic" },
      { key: "resourceSummary", label: "Why this resource is relevant", placeholder: "Short relevance note", type: "textarea" },
    ];
  } else if (/coupon/.test(name)) {
    fields = [
      { key: "offerTitle", label: "Offer title", placeholder: "Public offer title", required: true },
      { key: "couponCode", label: "Coupon code", placeholder: "Public coupon code" },
      { key: "offerExpiry", label: "Offer expiry", placeholder: "", type: "date" },
    ];
  } else {
    fields = [
      { key: "submissionTitle", label: "Submission title", placeholder: "A short descriptive title", required: true },
      { key: "submissionCategory", label: "Category / topic", placeholder: "Relevant category" },
    ];
  }

  return { fields, fileKind, fileRequired, fileLabel, fileAccept, maxFileBytes };
}
