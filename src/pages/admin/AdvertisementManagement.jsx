import { useState } from "react";
import { Link } from "react-router-dom";
import {
  createAdvertisement,
  uploadAdvertisementPng,
  publishAdvertisement,
} from "../data/index.js";

function AdvertisementManagement({
  advertisements,
  setAdvertisements,
  setActiveAdvertisement,
}) {
  const [error, setError] = useState("");
  const [previewAdvertisement, setPreviewAdvertisement] = useState(null);
  const [sponsor, setSponsor] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);
function handleUpload(event) {
  const file = event.target.files[0];

  if (!file) {
    return;
  }

  if (file.type !== "image/png" || file.size > 5 * 1024 * 1024) {
    setError("Choose a PNG image no larger than 5 MB.");
    return;
  }
  
  const newAdvertisement = {
    id: Date.now(),
    name: file.name,
    type: file.type,
    url: URL.createObjectURL(file),
    file,
  };

  setPreviewAdvertisement(newAdvertisement);
  setError("");
}

async function selectAdvertisement(advertisement) {
  if (isPublishing) return;

  if (!advertisement.serverId && (!advertisement.file || !sponsor.trim())) {
    setError("Choose a PNG and enter a sponsor before publishing.");
    return;
  }

  if (!window.confirm("Publish this advertisement on user dashboards?")) return;

  setIsPublishing(true);
  setError("");
  let draft = advertisement;

  try {
    if (!draft.serverId) {
      const saved = await createAdvertisement({
        title: draft.name,
        sponsor: sponsor.trim(),
      });
      draft = { ...draft, serverId: saved._id };
      setPreviewAdvertisement(draft);
    }

    if (!draft.uploaded) {
      await uploadAdvertisementPng(draft.serverId, draft.file);
      draft = { ...draft, uploaded: true };
      setPreviewAdvertisement(draft);
    }

    await publishAdvertisement(draft.serverId);

    setActiveAdvertisement(draft);
    setAdvertisements((previous) => [
      ...previous.filter((ad) => ad.id !== draft.id),
      draft,
    ]);
    setPreviewAdvertisement(null);
  } catch (error) {
    setError(error.message);
  } finally {
    setIsPublishing(false);
  }
}

  return (
      <main className="advertisement-page">
    <div className="d-flex justify-content-between align-items-start mb-4">
      <div>
        <h1>Advertisement Management</h1>
        <p>Upload and select advertisements for user dashboards.</p>
      </div>

      <Link to="/admin-dashboard" className="btn btn-outline-primary">
        Back to Admin Dashboard
      </Link>
    </div>

      <section className="card p-4 mb-4">
        <h2 className="h5">Upload New Advertisement</h2>
        <label htmlFor="advertisement-file" className="form-label">
          Choose a PNG image
        </label>
        <input
          id="advertisement-file"
          className="form-control mb-3"
          type="file"
          accept="image/png"
          onChange={handleUpload}
          disabled={isPublishing}
        />
        <label htmlFor="advertisement-sponsor">Sponsor</label>
        <input
          id="advertisement-sponsor"
          className="form-control"
          value={sponsor}
          onChange={(event) => setSponsor(event.target.value)}
          disabled={isPublishing}
        />

        {error && <p className="error-message">{error}</p>}
      </section>

      <div className="row g-4">
        <section className="col-md-8">
          {previewAdvertisement ? (
            <div className="card p-3">
              <h2>Advertisement Preview</h2>

              {previewAdvertisement.type.startsWith("image/") ? (
                <img
                  src={previewAdvertisement.url}
                  alt="Advertisement preview"
                  className="img-fluid rounded"
                />
              ) : (
                <video
                  src={previewAdvertisement.url}
                  className="w-100 rounded"
                  controls
                />
              )}

              <button
                type="button"
                className="btn btn-primary mt-2"
                onClick={() =>
                  selectAdvertisement(previewAdvertisement)
                }
              >
                Publish Advertisement
              </button>
            </div>
          ) : (
            <p>Upload or select an advertisement to preview it.</p>
          )}
        </section>

        <aside className="col-md-4">
          <h2>Previous Advertisements</h2>

          {advertisements.length === 0 ? (
            <p>No advertisements have been published.</p>
          ) : (
            advertisements.map((advertisement) => (
              <button
                key={advertisement.id}
                type="button"
                className="btn btn-light w-100 text-start mb-2"
                onClick={() =>
                  setPreviewAdvertisement(advertisement)
                }
              >
                {advertisement.name}
              </button>
            ))
          )}
        </aside>
      </div>
    </main>
  );
}

export default AdvertisementManagement;