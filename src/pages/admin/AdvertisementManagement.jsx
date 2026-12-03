import { useState, useEffect} from "react";
import { Link } from "react-router-dom";
import {
  createAdvertisement,
  uploadAdvertisementImage,
  publishAdvertisement,
  getAdvertisementHistory,
  getAdvertisementPreview,
  unpublishAdvertisement,
  removeAdvertisement,
} from "../data/index.js";

function AdvertisementManagement() {
  const [error, setError] = useState("");
  const [previewAdvertisement, setPreviewAdvertisement] = useState(null);
  const [sponsor, setSponsor] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);
  const [savedAds, setSavedAds] = useState([]);
  const [historyVersion, setHistoryVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getAdvertisementHistory()
      .then((ads) => {
        if (!cancelled) setSavedAds(ads);
      })
      .catch((error) => {
        if (!cancelled) setError(error.message);
      });

    return () => {
      cancelled = true;
    };
  }, [historyVersion]);

  const previewUrl = previewAdvertisement?.url;

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function previewSavedAd(ad) {
    setError("");

    try {
      const file = await getAdvertisementPreview(ad.id);
      setPreviewAdvertisement({
        id: ad.id,
        serverId: ad.id,
        name: ad.title,
        type: file.type,
        url: URL.createObjectURL(file),
        uploaded: true,
      });
    } catch (error) {
      setError(error.message);
    }
  }
function handleUpload(event) {
  const file = event.target.files[0];

  if (!file) {
    return;
  }

  if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 5 * 1024 * 1024) {
    setError("Choose a PNG or JPEG image no larger than 5 MB.");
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
    setError("Choose a PNG/JEPG and enter a sponsor before publishing.");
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
      await uploadAdvertisementImage(draft.serverId, draft.file);
      draft = { ...draft, uploaded: true };
      setPreviewAdvertisement(draft);
    }

    await publishAdvertisement(draft.serverId);

    setHistoryVersion((version) => version + 1);
    setPreviewAdvertisement(null);
  } catch (error) {
    setError(error.message);
  } finally {
    setIsPublishing(false);
  }
}

async function changeAdHistory(ad) {
  if (isPublishing) return;

  const message = ad
    ? `Remove "${ad.title}" from previous advertisements?`
    : "Unpublish the current advertisement? It will stay in history.";

  if (!window.confirm(message)) return;

  setIsPublishing(true);
  setError("");

  try {
    if (ad) {
      await removeAdvertisement(ad.id);
      if (previewAdvertisement?.serverId === ad.id) {
        setPreviewAdvertisement(null);
      }
    } else {
      await unpublishAdvertisement();
    }

    setHistoryVersion((version) => version + 1);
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
          accept="image/png,image/jpeg"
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

              <img
                src={previewAdvertisement.url}
                alt="Advertisement preview"
                className="img-fluid rounded"
              />

              <button
                type="button"
                className="btn btn-primary mt-2"
                onClick={() => selectAdvertisement(previewAdvertisement)}
                disabled={isPublishing}
              >
                {isPublishing ? "Publishing…" : "Publish Advertisement"}
              </button>
            </div>
          ) : (
            <p>Upload or select an advertisement to preview it.</p>
          )}
        </section>

        <aside className="col-md-4">
          <h2>Previous Advertisements</h2>

          <button
            type="button"
            className="btn btn-outline-secondary btn-sm mb-3"
            onClick={() => changeAdHistory()}
            disabled={isPublishing || !savedAds.some((ad) => ad.isActive)}
          >
            Unpublish current ad
          </button>

          {savedAds.length === 0 ? (
            <p>No advertisements have been published.</p>
          ) : savedAds.map((ad) => (
            <div key={ad.id} className="ad-history-row mb-2">
              <button
                type="button"
                className="btn btn-light flex-grow-1 text-start"
                onClick={() => previewSavedAd(ad)}
                disabled={isPublishing}
              >
                {ad.title}{ad.isActive ? " (Active)" : ""}
              </button>

              <button
                type="button"
                className="btn btn-outline-danger btn-sm ad-history-remove"
                aria-label={`Remove ${ad.title} from history`}
                onClick={() => changeAdHistory(ad)}
                disabled={isPublishing}
              >
                ×
              </button>
            </div>
          ))}
        </aside>
      </div>
    </main>
  );
}

export default AdvertisementManagement;