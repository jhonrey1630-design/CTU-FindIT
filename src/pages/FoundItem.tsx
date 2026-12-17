import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import "./FoundItem.css";

type FoundItemProps = {
  onBack: () => void;
  onSubmitted: () => void;
};

function FoundItem({ onBack, onSubmitted }: FoundItemProps) {
  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [dateFound, setDateFound] = useState("");
  const [locationFound, setLocationFound] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);

  const [reporterName, setReporterName] = useState("");
  const [defaultContact, setDefaultContact] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let ignore = false;

    async function loadUserProfile() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user || ignore) return;

      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, email")
        .eq("id", user.id)
        .maybeSingle();

      if (ignore) return;

      const resolvedName = profile?.full_name?.trim() || "";
      const resolvedContact = profile?.email?.trim() || user.email || "";

      setReporterName(resolvedName);
      setDefaultContact(resolvedContact);
      setContactInfo((current) => current || resolvedContact);
    }

    void loadUserProfile();

    return () => {
      ignore = true;
    };
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const form = e.currentTarget;

    setError("");
    setSuccess("");
    setSubmitting(true);

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setError("Please log in before reporting an item.");
        return;
      }

      let resolvedReporterName = reporterName;
      if (!resolvedReporterName) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", user.id)
          .maybeSingle();

        resolvedReporterName = profile?.full_name?.trim() || "CTU Student";
        setReporterName(resolvedReporterName);
      }

      let imageUrl: string | null = null;

      // Upload photo to Supabase Storage
      if (photo) {
        const safeFileName = photo.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const filePath = `${user.id}/${crypto.randomUUID()}-${safeFileName}`;

        const { error: uploadError } = await supabase.storage
          .from("item-images")
          .upload(filePath, photo);

        if (uploadError) {
          setError(uploadError.message);
          return;
        }

        const { data: imageData } = supabase.storage
          .from("item-images")
          .getPublicUrl(filePath);

        imageUrl = imageData.publicUrl;
      }

      const combinedDetails = [
        description.trim(),
        contactInfo.trim() ? `Contact: ${contactInfo.trim()}` : "",
      ]
        .filter(Boolean)
        .join(" | ");

      // Save item information to Supabase
      const { error: insertError } = await supabase.from("items").insert({
        user_id: user.id,
        reporter_name: resolvedReporterName,
        item_name: itemName.trim(),
        category: category || "Others",
        description: combinedDetails,
        location: locationFound.trim(),
        date_lost_found: dateFound,
        item_kind: "found", // Original report type
        status: "found",
        image_url: imageUrl,
      });

      if (insertError) {
        setError(insertError.message);
        return;
      }

      setSuccess("");

      setItemName("");
      setCategory("");
      setDescription("");
      setDateFound("");
      setLocationFound("");
      setPhoto(null);

      form.reset();
      setContactInfo(defaultContact);

      onSubmitted();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="found-page">
      <div className="found-container">
        <button type="button" className="found-back" onClick={onBack}>
          ← Back to Dashboard
        </button>

        <h1>Report Found Item</h1>
        <p>Help another student recover their missing belongings.</p>

        <form onSubmit={handleSubmit}>
          <label>Item Name</label>
          <input
            type="text"
            placeholder="Example: Black Wallet"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            required
          />

          <label>Category</label>
          <select
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="" disabled>
              Select category
            </option>
            <option value="Electronics">Electronics</option>
            <option value="Personal Belongings">Personal Belongings</option>
            <option value="School Supplies">School Supplies</option>
            <option value="Clothing">Clothing</option>
            <option value="Others">Others</option>
          </select>

          <label>Description</label>
          <textarea
            placeholder="Describe the item you found..."
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />

          <label>Date Found</label>
          <input
            type="date"
            value={dateFound}
            onChange={(e) => setDateFound(e.target.value)}
            required
          />

          <label>Location Found</label>
          <input
            type="text"
            placeholder="Example: CTU Library"
            value={locationFound}
            onChange={(e) => setLocationFound(e.target.value)}
            required
          />

          <label>Contact Information</label>
          <input
            type="text"
            placeholder="Enter your contact number or email"
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
            required
          />

          <label>Upload Item Photo (Optional)</label>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => {
              setPhoto(e.target.files?.[0] || null);
            }}
          />

          {error && <p className="error-message">{error}</p>}
          {success && <p className="success-message">{success}</p>}

          <button type="submit" className="found-submit" disabled={submitting}>
            {submitting ? "Submitting..." : "Submit Found Item Report"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default FoundItem;
