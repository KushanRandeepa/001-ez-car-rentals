/**
 * Admin Add / Edit Vehicle form controller with Cloudflare R2 multi-image uploader.
 * Supports Rental only, Sale only, or Both in a single Firestore vehicle record.
 */
(async function initVehicleForm() {
  if (!window.EZAdmin.mountShell('vehicle-form')) return;
  const esc = window.EZUtils.escapeHtml;
  const vehicleId = window.EZUtils.getQueryParam('id');
  const form = document.getElementById('vehicle-form');
  const classSelect = document.getElementById('v-classification');
  const rentalSection = document.getElementById('rental-fields-panel');
  const saleSection = document.getElementById('sale-fields-panel');
  const fileInput = document.getElementById('v-image-upload');
  const imgGrid = document.getElementById('uploaded-images-grid');

  let images = [];

  function toggleSections() {
    const val = classSelect.value;
    rentalSection.hidden = val === 'sale';
    saleSection.hidden = val === 'rental';
  }
  classSelect.addEventListener('change', toggleSections);
  toggleSections();

  function renderImages() {
    if (!images.length) {
      imgGrid.innerHTML = `<p style="color:var(--muted);font-size:0.86rem;">No images uploaded yet.</p>`;
      return;
    }
    imgGrid.innerHTML = images
      .map(
        (img, idx) => `
        <div class="image-tile ${img.isPrimary ? 'primary' : ''}">
          <img src="${esc(img.url)}" alt="${esc(img.alt || 'Vehicle image')}">
          <div class="image-tile-actions">
            <button type="button" class="btn btn-outline btn-sm set-primary-btn" data-idx="${idx}" title="Set as main photo">
              ${img.isPrimary ? 'Main' : 'Set Main'}
            </button>
            <button type="button" class="btn btn-danger btn-sm remove-img-btn" data-idx="${idx}">Del</button>
          </div>
        </div>`
      )
      .join('');

    document.querySelectorAll('.set-primary-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const i = Number(btn.dataset.idx);
        images = images.map((img, idx) => ({ ...img, isPrimary: idx === i }));
        renderImages();
      });
    });

    document.querySelectorAll('.remove-img-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const i = Number(btn.dataset.idx);
        const target = images[i];
        images.splice(i, 1);
        if (images.length && !images.some((m) => m.isPrimary)) images[0].isPrimary = true;
        renderImages();
        if (target?.key && !vehicleId) {
          // Clean up orphaned R2 upload on unsaved new vehicles
          window.EZAdmin.api('/api/admin/media', { method: 'DELETE', body: { key: target.key } }).catch(() => {});
        }
      });
    });
  }

  fileInput?.addEventListener('change', async () => {
    const files = Array.from(fileInput.files || []);
    if (!files.length) return;
    window.EZAdmin.showNotice('vform-notice', `Uploading ${files.length} image(s) to Cloudflare R2...`, 'info');
    try {
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('folder', 'vehicles');
        const res = await window.EZAdmin.api('/api/admin/media/upload', { method: 'POST', body: fd });
        images.push({
          key: res.image.key,
          url: res.image.url,
          alt: `${document.getElementById('v-brand').value} ${document.getElementById('v-model').value}`.trim(),
          isPrimary: images.length === 0,
          order: images.length,
        });
      }
      renderImages();
      window.EZAdmin.showNotice('vform-notice', 'Images uploaded successfully.', 'success');
    } catch (err) {
      window.EZAdmin.showNotice('vform-notice', err.message || 'Image upload failed.', 'error');
    } finally {
      fileInput.value = '';
    }
  });

  // Load existing vehicle for editing
  if (vehicleId) {
    document.getElementById('form-page-title').textContent = 'Edit Vehicle';
    try {
      const res = await window.EZAdmin.api(`/api/vehicles/${encodeURIComponent(vehicleId)}`);
      const v = res.vehicle;
      if (v) {
        document.getElementById('v-brand').value = v.brand || '';
        document.getElementById('v-model').value = v.model || '';
        document.getElementById('v-year').value = v.year || '';
        document.getElementById('v-reg').value = v.registrationNumber || '';
        document.getElementById('v-show-reg').checked = Boolean(v.showRegistrationPublicly);
        document.getElementById('v-category').value = v.category || 'Sedan';
        document.getElementById('v-classification').value = v.classification || 'rental';
        document.getElementById('v-transmission').value = v.specs?.transmission || 'Automatic';
        document.getElementById('v-fuel').value = v.specs?.fuelType || 'Petrol';
        document.getElementById('v-engine').value = v.specs?.engineCapacity || '';
        document.getElementById('v-passengers').value = v.specs?.passengerCapacity || 5;
        document.getElementById('v-mileage').value = v.specs?.mileage ?? '';
        document.getElementById('v-ac').checked = v.specs?.airConditioning !== false;
        document.getElementById('v-color').value = v.specs?.color || '';
        document.getElementById('v-condition').value = v.specs?.condition || 'Used';
        document.getElementById('v-description').value = v.description || '';
        document.getElementById('v-daily-rate').value = v.rental?.dailyRate ?? '';
        document.getElementById('v-deposit').value = v.rental?.deposit ?? '';
        document.getElementById('v-mileage-limit').value = v.rental?.mileageLimitPerDay ?? '';
        document.getElementById('v-rental-terms').value = v.rental?.terms || '';
        document.getElementById('v-rental-status').value = v.availability?.rental || 'available';
        document.getElementById('v-sale-price').value = v.sale?.price ?? '';
        document.getElementById('v-sale-negotiable').checked = Boolean(v.sale?.negotiable);
        document.getElementById('v-sale-status').value = v.availability?.sale || 'available';
        document.getElementById('v-featured-rental').checked = Boolean(v.featuredRental);
        document.getElementById('v-featured-sale').checked = Boolean(v.featuredSale);
        images = Array.isArray(v.images) ? v.images : [];
        toggleSections();
      }
    } catch (err) {
      window.EZAdmin.showNotice('vform-notice', err.message || 'Could not load vehicle.', 'error');
    }
  }
  renderImages();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const classification = classSelect.value;
    const payload = {
      brand: document.getElementById('v-brand').value.trim(),
      model: document.getElementById('v-model').value.trim(),
      year: Number(document.getElementById('v-year').value),
      registrationNumber: document.getElementById('v-reg').value.trim(),
      showRegistrationPublicly: document.getElementById('v-show-reg').checked,
      category: document.getElementById('v-category').value,
      classification,
      specs: {
        transmission: document.getElementById('v-transmission').value,
        fuelType: document.getElementById('v-fuel').value,
        engineCapacity: document.getElementById('v-engine').value.trim(),
        passengerCapacity: Number(document.getElementById('v-passengers').value || 5),
        mileage: document.getElementById('v-mileage').value ? Number(document.getElementById('v-mileage').value) : null,
        airConditioning: document.getElementById('v-ac').checked,
        color: document.getElementById('v-color').value.trim(),
        condition: document.getElementById('v-condition').value.trim(),
      },
      description: document.getElementById('v-description').value.trim(),
      rental:
        classification === 'rental' || classification === 'both'
          ? {
              dailyRate: Number(document.getElementById('v-daily-rate').value || 0),
              deposit: document.getElementById('v-deposit').value ? Number(document.getElementById('v-deposit').value) : null,
              mileageLimitPerDay: document.getElementById('v-mileage-limit').value
                ? Number(document.getElementById('v-mileage-limit').value)
                : null,
              terms: document.getElementById('v-rental-terms').value.trim(),
            }
          : null,
      sale:
        classification === 'sale' || classification === 'both'
          ? {
              price: Number(document.getElementById('v-sale-price').value || 0),
              negotiable: document.getElementById('v-sale-negotiable').checked,
            }
          : null,
      availability: {
        rental: document.getElementById('v-rental-status').value,
        sale: document.getElementById('v-sale-status').value,
      },
      images,
      featuredRental: document.getElementById('v-featured-rental').checked,
      featuredSale: document.getElementById('v-featured-sale').checked,
      published: true,
    };

    try {
      if (vehicleId) {
        await window.EZAdmin.api(`/api/admin/vehicles/${encodeURIComponent(vehicleId)}`, {
          method: 'PUT',
          body: payload,
        });
      } else {
        await window.EZAdmin.api('/api/admin/vehicles', { method: 'POST', body: payload });
      }
      window.EZAdmin.showNotice('vform-notice', 'Vehicle saved successfully!', 'success');
      setTimeout(() => {
        window.location.href = './vehicles.html';
      }, 650);
    } catch (err) {
      const msg = err.details ? err.details.join(' ') : err.message;
      window.EZAdmin.showNotice('vform-notice', msg || 'Failed to save vehicle.', 'error');
    }
  });
})();
