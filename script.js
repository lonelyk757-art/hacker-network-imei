document.addEventListener('DOMContentLoaded', () => {
    const checkBtn = document.getElementById('check-btn');
    const imeiInput = document.getElementById('imei-input');
    const loading = document.getElementById('loading');
    const resultContainer = document.getElementById('result-container');

    checkBtn.addEventListener('click', async () => {
        const imei = imeiInput.value.trim();
        if (imei.length < 15) {
            alert('SYSTEM ERROR: INVALID IMEI LENGTH. EXPECTED 15 DIGITS.');
            return;
        }

        // Reset UI
        resultContainer.classList.add('hidden');
        loading.classList.remove('hidden');
        checkBtn.disabled = true;

        try {
            const data = await imeiCheck(imei);
            if (data.success) {
                renderResults(data.results);
            } else {
                alert('INTERCEPT FAILED: ' + data.error);
            }
        } catch (error) {
            alert('CRITICAL SYSTEM ERROR: ' + error.message);
        } finally {
            loading.classList.add('hidden');
            checkBtn.disabled = false;
        }
    });

    async function imeiCheck(imei) {
        try {
            // Using a CORS proxy for browser-side fetch if needed, 
            // but first trying direct fetch as per original script logic.
            const res = await fetch(
                `https://dash.imei.info/api/check/0/?imei=${encodeURIComponent(imei)}&API_KEY=f43f0d0c-27b0-408a-abd0-585fabea6adf`,
                {
                    headers: {
                        'Accept': 'application/json, text/plain, */*',
                    }
                }
            );

            const data = await res.json();
            if (!data.result?.header) throw new Error('Invalid response from satellite');

            const { header, items } = data.result;
            const toKey = (s) => s.trim().replace(/\s+/g, '_');
            const bool = (v) => v === 'True' ? 'Support' : v === 'False' ? 'Not support' : v;

            const result = {};
            let group = null, i = 0;

            while (i < items.length) {
                if (items[i].role === 'header') {
                    group = toKey(items[i].title);
                    result[group] = {};
                    i++;

                    while (i < items.length && items[i].role !== 'header') {
                        if (items[i].role === 'item') {
                            result[group][toKey(items[i].title)] = group === 'Network' ? bool(items[i].content) : items[i].content;
                        }
                        if (items[i].role === 'button' && items[i].title === 'Full device specification') {
                            result.full_spec = items[i].content;
                            i = items.length;
                            break;
                        }
                        i++;
                    }
                } else {
                    i++;
                }
            }

            return {
                success: true,
                results: { imei: header.imei, brand: header.brand, model: header.model, photo: header.photo, ...result }
            };

        } catch (err) {
            console.error(err);
            return { success: false, error: err.message };
        }
    }

    function renderResults(res) {
        resultContainer.innerHTML = `
            <div class="result-header">
                ${res.photo ? `<img src="${res.photo}" class="device-photo" alt="Device">` : ''}
                <div class="device-info">
                    <h2>${res.brand} ${res.model}</h2>
                    <p class="data-label">IMEI: ${res.imei}</p>
                </div>
            </div>
            <div class="data-grid">
                ${Object.entries(res).map(([key, value]) => {
                    if (['imei', 'brand', 'model', 'photo', 'full_spec'].includes(key)) return '';
                    if (typeof value === 'object') {
                        return Object.entries(value).map(([subKey, subValue]) => `
                            <div class="data-item">
                                <div class="data-label">${subKey.replace(/_/g, ' ')}</div>
                                <div class="data-value">${subValue}</div>
                            </div>
                        `).join('');
                    }
                    return `
                        <div class="data-item">
                            <div class="data-label">${key.replace(/_/g, ' ')}</div>
                            <div class="data-value">${value}</div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
        resultContainer.classList.remove('hidden');
    }
});
