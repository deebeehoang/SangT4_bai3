// API Configuration
const API_BASE_URL = 'https://api.escuelajs.co/api/v1';
const PRODUCTS_ENDPOINT = `${API_BASE_URL}/products`;
const DEFAULT_IMAGE = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%22300%22 height=%22300%22%3E%3Crect fill=%22%23f0f0f0%22 width=%22300%22 height=%22300%22/%3E%3Ctext x=%2250%25%22 y=%2250%25%22 font-size=%2230%22 fill=%22%23999%22 text-anchor=%22middle%22 dominant-baseline=%22middle%22%3ENo Image%3C/text%3E%3C/svg%3E';

// Global State
let allProducts = [];
let filteredProducts = [];
let currentPage = 1;
let itemsPerPage = 10;
let sortField = null;
let sortOrder = 'asc';
let currentDetailProduct = null;
let selectedImageUrl = null;
let imagePickerContext = null;
let availableImages = [];

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    loadProducts();
});

/**
 * Fetch all products from the API
 */
async function loadProducts() {
    try {
        showLoadingSpinner(true);
        const response = await fetch(PRODUCTS_ENDPOINT);
        if (!response.ok) {
            throw new Error(`HTTP Error: ${response.status}`);
        }
        allProducts = await response.json();
        if (!Array.isArray(allProducts)) {
            allProducts = [];
        }
        // Extract available images from products
        availableImages = [];
        allProducts.forEach(product => {
            if (product.images && Array.isArray(product.images)) {
                availableImages.push(...product.images);
            }
        });
        availableImages = [...new Set(availableImages)]; // Remove duplicates
        
        filteredProducts = [...allProducts];
        currentPage = 1;
        renderTable();
        showToast(`Products loaded successfully! (${allProducts.length} items)`, 'success');
    } catch (error) {
        console.error('Error loading products:', error);
        showToast('Failed to load products. Please try again.', 'error');
        allProducts = [];
        filteredProducts = [];
        renderTable();
    } finally {
        showLoadingSpinner(false);
    }
}

/**
 * Render the product table
 */
function renderTable() {
    const tableBody = document.getElementById('tableBody');
    const emptyState = document.getElementById('emptyState');
    
    if (filteredProducts.length === 0) {
        tableBody.innerHTML = '';
        emptyState.style.display = 'block';
        updatePaginationInfo();
        renderPaginationControls();
        return;
    }

    emptyState.style.display = 'none';

    // Calculate pagination
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = Math.min(startIndex + itemsPerPage, filteredProducts.length);
    const paginatedProducts = filteredProducts.slice(startIndex, endIndex);

    // Render rows
    tableBody.innerHTML = paginatedProducts.map(product => {
        const imageUrl = product.images && product.images.length > 0 ? product.images[0] : DEFAULT_IMAGE;
        return `
        <tr title="${(product.description || 'No description').substring(0, 100)}">
            <td>${product.id}</td>
            <td><strong>${(product.title || 'Unknown').substring(0, 50)}</strong></td>
            <td>
                <span class="price-badge">$${parseFloat(product.price || 0).toFixed(2)}</span>
            </td>
            <td>
                <span class="category-badge">${product.category?.name || 'Unknown'}</span>
            </td>
            <td>
                <img src="${imageUrl}" alt="${product.title}" class="product-image" onerror="this.src='${DEFAULT_IMAGE}'">
            </td>
            <td>
                <div class="action-buttons">
                    <button class="btn-action btn-view" onclick="viewDetail(${product.id})">
                        <i class="fas fa-eye"></i> View
                    </button>
                    <button class="btn-action btn-delete" onclick="deleteProduct(${product.id})">
                        <i class="fas fa-trash"></i> Delete
                    </button>
                </div>
            </td>
        </tr>
    `;
    }).join('');

    updatePaginationInfo();
    renderPaginationControls();
}

/**
 * Update pagination info text
 */
function updatePaginationInfo() {
    const startIndex = (currentPage - 1) * itemsPerPage + 1;
    const endIndex = Math.min(currentPage * itemsPerPage, filteredProducts.length);
    
    document.getElementById('startIndex').textContent = filteredProducts.length > 0 ? startIndex : 0;
    document.getElementById('endIndex').textContent = endIndex;
    document.getElementById('totalItems').textContent = filteredProducts.length;
}

/**
 * Render pagination controls
 */
function renderPaginationControls() {
    const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
    const paginationControls = document.getElementById('paginationControls');
    paginationControls.innerHTML = '';

    if (totalPages <= 1) return;

    // Previous button
    const prevBtn = document.createElement('li');
    prevBtn.innerHTML = `<button onclick="previousPage()" ${currentPage === 1 ? 'disabled' : ''}>← Previous</button>`;
    paginationControls.appendChild(prevBtn);

    // Page numbers
    const maxVisible = 5;
    let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let endPage = Math.min(totalPages, startPage + maxVisible - 1);
    if (endPage - startPage < maxVisible - 1) {
        startPage = Math.max(1, endPage - maxVisible + 1);
    }

    if (startPage > 1) {
        const firstBtn = document.createElement('li');
        firstBtn.innerHTML = `<button onclick="goToPage(1)">1</button>`;
        paginationControls.appendChild(firstBtn);

        if (startPage > 2) {
            const dots = document.createElement('li');
            dots.innerHTML = '<span style="padding: 8px 12px; color: #999;">...</span>';
            paginationControls.appendChild(dots);
        }
    }

    for (let i = startPage; i <= endPage; i++) {
        const pageBtn = document.createElement('li');
        pageBtn.innerHTML = `<button onclick="goToPage(${i})" class="${i === currentPage ? 'active' : ''}">${i}</button>`;
        paginationControls.appendChild(pageBtn);
    }

    if (endPage < totalPages) {
        if (endPage < totalPages - 1) {
            const dots = document.createElement('li');
            dots.innerHTML = '<span style="padding: 8px 12px; color: #999;">...</span>';
            paginationControls.appendChild(dots);
        }

        const lastBtn = document.createElement('li');
        lastBtn.innerHTML = `<button onclick="goToPage(${totalPages})">${totalPages}</button>`;
        paginationControls.appendChild(lastBtn);
    }

    // Next button
    const nextBtn = document.createElement('li');
    nextBtn.innerHTML = `<button onclick="nextPage()" ${currentPage === totalPages ? 'disabled' : ''}>Next →</button>`;
    paginationControls.appendChild(nextBtn);
}

/**
 * Handle pagination navigation
 */
function goToPage(page) {
    const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
    if (page >= 1 && page <= totalPages) {
        currentPage = page;
        renderTable();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

function previousPage() {
    if (currentPage > 1) {
        goToPage(currentPage - 1);
    }
}

function nextPage() {
    const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
    if (currentPage < totalPages) {
        goToPage(currentPage + 1);
    }
}

/**
 * Handle search functionality
 */
function handleSearch() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    currentPage = 1;
    
    if (searchTerm === '') {
        filteredProducts = [...allProducts];
    } else {
        filteredProducts = allProducts.filter(product => 
            product.title.toLowerCase().includes(searchTerm) ||
            product.description?.toLowerCase().includes(searchTerm) ||
            product.category?.name?.toLowerCase().includes(searchTerm)
        );
    }

    renderTable();
}

/**
 * Handle items per page change
 */
function handleItemsPerPageChange() {
    itemsPerPage = parseInt(document.getElementById('itemsPerPage').value);
    currentPage = 1;
    renderTable();
}

/**
 * Sort table by field
 */
function sortTable(field) {
    // Reset all sort icons
    document.querySelectorAll('.sort-icon').forEach(icon => {
        icon.textContent = '';
        icon.classList.remove('active');
    });

    if (sortField === field) {
        sortOrder = sortOrder === 'asc' ? 'desc' : 'asc';
    } else {
        sortField = field;
        sortOrder = 'asc';
    }

    // Sort the filtered products
    filteredProducts.sort((a, b) => {
        let aVal = a[field];
        let bVal = b[field];

        // Handle numeric fields
        if (field === 'price' || field === 'id') {
            aVal = parseFloat(aVal);
            bVal = parseFloat(bVal);
        } else if (field === 'title') {
            aVal = String(aVal).toLowerCase();
            bVal = String(bVal).toLowerCase();
        }

        if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
        return 0;
    });

    // Update sort icon
    const iconElement = document.getElementById(`sort${field.charAt(0).toUpperCase() + field.slice(1)}`);
    if (iconElement) {
        iconElement.textContent = sortOrder === 'asc' ? '↑' : '↓';
        iconElement.classList.add('active');
    }

    currentPage = 1;
    renderTable();
}

/**
 * View product details
 */
function viewDetail(productId) {
    currentDetailProduct = allProducts.find(p => p.id === productId);
    if (!currentDetailProduct) return;

    const detailContent = document.getElementById('detailContent');
    const images = currentDetailProduct.images || [];
    const imageHtml = images.length > 0 
        ? images.map((img, idx) => `<img src="${img}" alt="Image ${idx + 1}" class="image-preview" onerror="this.src='${DEFAULT_IMAGE}';">`).join('')
        : `<img src="${DEFAULT_IMAGE}" alt="No Image" class="image-preview">`;

    detailContent.innerHTML = `
        <div class="detail-row">
            <div class="detail-label">ID:</div>
            <div class="detail-value">${currentDetailProduct.id}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Title:</div>
            <div class="detail-value"><strong>${currentDetailProduct.title}</strong></div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Price:</div>
            <div class="detail-value"><span class="price-badge">$${parseFloat(currentDetailProduct.price).toFixed(2)}</span></div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Category:</div>
            <div class="detail-value"><span class="category-badge">${currentDetailProduct.category?.name || 'Unknown'}</span></div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Description:</div>
            <div class="detail-value description-text">${currentDetailProduct.description || 'No description available'}</div>
        </div>
        <div class="detail-row">
            <div class="detail-label">Images:</div>
            <div class="detail-value">${imageHtml}</div>
        </div>
    `;

    const detailModal = new bootstrap.Modal(document.getElementById('detailModal'));
    detailModal.show();
}

/**
 * Open edit modal
 */
function openEditModal() {
    if (!currentDetailProduct) return;

    document.getElementById('editTitle').value = currentDetailProduct.title;
    document.getElementById('editPrice').value = currentDetailProduct.price;
    document.getElementById('editCategory').value = currentDetailProduct.category?.name || '';
    document.getElementById('editDescription').value = currentDetailProduct.description || '';
    document.getElementById('editImages').value = (currentDetailProduct.images || []).join('\n');

    // Close detail modal and open edit modal
    bootstrap.Modal.getInstance(document.getElementById('detailModal')).hide();
    const editModal = new bootstrap.Modal(document.getElementById('editModal'));
    editModal.show();
}

/**
 * Save edit
 */
async function saveEdit() {
    if (!currentDetailProduct) return;

    const imageUrls = document.getElementById('editImages').value
        .split('\n')
        .map(url => url.trim())
        .filter(url => url !== '');
    
    // Validate that at least one image is provided
    if (imageUrls.length === 0) {
        showToast('Please provide at least one image URL', 'error');
        return;
    }

    // Validate all image URLs
    for (let url of imageUrls) {
        if (!isValidUrl(url)) {
            showToast(`Invalid image URL: ${url}. Please use valid URLs starting with http:// or https://`, 'error');
            return;
        }
    }

    const title = document.getElementById('editTitle').value.trim();
    const priceStr = document.getElementById('editPrice').value.trim();

    if (!title || !priceStr) {
        showToast('Please fill in all required fields', 'error');
        return;
    }

    const updatedProduct = {
        title: title,
        price: parseFloat(priceStr),
        description: document.getElementById('editDescription').value.trim(),
        images: imageUrls
    };

    try {
        showLoadingSpinner(true);
        const response = await fetch(`${PRODUCTS_ENDPOINT}/${currentDetailProduct.id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(updatedProduct)
        });

        if (!response.ok) {
            const errorData = await response.text();
            console.error('API Error:', errorData);
            
            // If API doesn't support updates, update locally only
            if (response.status === 400 || response.status === 404) {
                showToast('Note: External API does not support product updates. Changes saved locally only.', 'info');
                
                // Update local data
                const index = allProducts.findIndex(p => p.id === currentDetailProduct.id);
                if (index !== -1) {
                    allProducts[index] = { ...allProducts[index], ...updatedProduct };
                    imageUrls.forEach(url => {
                        if (!availableImages.includes(url)) {
                            availableImages.push(url);
                        }
                    });
                    filteredProducts = [...allProducts];
                }

                const editModal = bootstrap.Modal.getInstance(document.getElementById('editModal'));
                if (editModal) editModal.hide();
                renderTable();
            } else {
                throw new Error(`HTTP ${response.status}: Failed to update product`);
            }
        } else {
            const updatedData = await response.json();
            
            // Update local data
            const index = allProducts.findIndex(p => p.id === currentDetailProduct.id);
            if (index !== -1) {
                allProducts[index] = { ...allProducts[index], ...updatedProduct };
                imageUrls.forEach(url => {
                    if (!availableImages.includes(url)) {
                        availableImages.push(url);
                    }
                });
                filteredProducts = [...allProducts];
            }

            const editModal = bootstrap.Modal.getInstance(document.getElementById('editModal'));
            if (editModal) editModal.hide();
            renderTable();
            showToast('Product updated successfully!', 'success');
        }
    } catch (error) {
        console.error('Error updating product:', error);
        showToast('Failed to update product: ' + error.message, 'error');
    } finally {
        showLoadingSpinner(false);
    }
}

/**
 * Open create modal
 */
function openCreateModal() {
    document.getElementById('createForm').reset();
    const createModal = new bootstrap.Modal(document.getElementById('createModal'));
    createModal.show();
}

/**
 * Save new product
 */
async function saveCreate() {
    const imageUrl = document.getElementById('createImages').value.trim();
    
    // Validate image URL
    if (!imageUrl) {
        showToast('Image URL is required. Please select or enter a valid image URL.', 'error');
        return;
    }

    if (!isValidUrl(imageUrl)) {
        showToast('Invalid image URL. Please enter a valid URL starting with http:// or https://', 'error');
        return;
    }

    const title = document.getElementById('createTitle').value.trim();
    const priceStr = document.getElementById('createPrice').value.trim();
    const categoryIdStr = document.getElementById('createCategory').value.trim();

    if (!title || !priceStr || !categoryIdStr) {
        showToast('Please fill in all required fields (Title, Price, Category ID)', 'error');
        return;
    }

    const newProduct = {
        title: title,
        price: parseFloat(priceStr),
        description: document.getElementById('createDescription').value.trim(),
        categoryId: parseInt(categoryIdStr),
        images: [imageUrl]
    };

    try {
        showLoadingSpinner(true);
        const response = await fetch(PRODUCTS_ENDPOINT, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(newProduct)
        });

        if (!response.ok) {
            const errorData = await response.text();
            const errorMsg = errorData ? JSON.parse(errorData).message : 'Unknown error';
            throw new Error(`HTTP ${response.status}: ${errorMsg}`);
        }

        const createdProduct = await response.json();
        if (createdProduct && createdProduct.id) {
            allProducts.unshift(createdProduct);
            if (createdProduct.images && createdProduct.images.length > 0) {
                availableImages.push(createdProduct.images[0]);
            }
            filteredProducts = [...allProducts];
            currentPage = 1;

            const createModal = bootstrap.Modal.getInstance(document.getElementById('createModal'));
            if (createModal) createModal.hide();
            renderTable();
            showToast('Product created successfully!', 'success');
        } else {
            throw new Error('Invalid response from server');
        }
    } catch (error) {
        console.error('Error creating product:', error);
        showToast('Failed to create product: ' + error.message, 'error');
    } finally {
        showLoadingSpinner(false);
    }
}

/**
 * Delete product
 */
async function deleteProduct(productId) {
    if (!confirm('Are you sure you want to delete this product?')) {
        return;
    }

    try {
        showLoadingSpinner(true);
        const response = await fetch(`${PRODUCTS_ENDPOINT}/${productId}`, {
            method: 'DELETE'
        });

        if (!response.ok && response.status !== 200) {
            console.error('API Error:', response.status);
            // API may not support delete, but we still remove locally
            if (response.status === 400 || response.status === 404) {
                showToast('Note: External API does not support product deletion. Removed from view.', 'info');
            } else {
                throw new Error(`HTTP ${response.status}`);
            }
        }

        allProducts = allProducts.filter(p => p.id !== productId);
        filteredProducts = filteredProducts.filter(p => p.id !== productId);

        // Adjust page if needed
        const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
        if (currentPage > totalPages && totalPages > 0) {
            currentPage = totalPages;
        } else if (totalPages === 0) {
            currentPage = 1;
        }

        renderTable();
        showToast('Product deleted successfully!', 'success');
    } catch (error) {
        console.error('Error deleting product:', error);
        showToast('Failed to delete product. Please try again.', 'error');
    } finally {
        showLoadingSpinner(false);
    }
}

/**
 * Export table data to CSV
 */
function exportToCSV() {
    const startIndex = (currentPage - 1) * itemsPerPage;
    const endIndex = Math.min(startIndex + itemsPerPage, filteredProducts.length);
    const dataToExport = filteredProducts.slice(startIndex, endIndex);

    if (dataToExport.length === 0) {
        showToast('No data to export on this page', 'error');
        return;
    }

    const headers = ['ID', 'Title', 'Price', 'Category', 'Description'];
    const rows = dataToExport.map(product => [
        product.id,
        `"${(product.title || '').replace(/"/g, '""')}"`,
        parseFloat(product.price || 0).toFixed(2),
        `"${(product.category?.name || 'Unknown').replace(/"/g, '""')}"`,
        `"${(product.description || '').replace(/"/g, '""')}"`
    ]);

    const csv = [
        headers.join(','),
        ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `products_${new Date().getTime()}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    setTimeout(() => URL.revokeObjectURL(url), 100);
    showToast(`Exported ${dataToExport.length} products to CSV`, 'success');
}

/**
 * Show loading spinner
 */
function showLoadingSpinner(show) {
    document.getElementById('loadingSpinner').style.display = show ? 'flex' : 'none';
}

/**
 * Show toast notification
 */
function showToast(message, type = 'info') {
    const toastContainer = document.querySelector('.toast-container') || createToastContainer();
    
    const toast = document.createElement('div');
    toast.className = `toast-message ${type}`;
    toast.textContent = message;
    
    toastContainer.appendChild(toast);
    
    setTimeout(() => {
        toast.remove();
    }, 3000);
}

/**
 * Create toast container if it doesn't exist
 */
function createToastContainer() {
    const container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
    return container;
}

/**
 * Validate URL
 */
function isValidUrl(string) {
    try {
        new URL(string);
        return string.startsWith('http://') || string.startsWith('https://');
    } catch (_) {
        return false;
    }
}

/**
 * Open image picker modal
 */
function openImagePicker(context) {
    imagePickerContext = context;
    selectedImageUrl = null;
    
    const pickerDiv = document.getElementById('imagePicker');
    pickerDiv.innerHTML = '';
    
    // Add available images from existing products
    if (availableImages.length > 0) {
        availableImages.forEach((url, index) => {
            if (url && isValidUrl(url)) {
                const item = document.createElement('div');
                item.className = 'image-grid-item';
                item.onclick = () => selectImageFromGrid(url, item);
                
                const img = document.createElement('img');
                img.src = url;
                img.onerror = () => {
                    item.style.opacity = '0.5';
                    img.alt = 'Failed to load';
                };
                item.appendChild(img);
                pickerDiv.appendChild(item);
            }
        });
    }
    
    // Add search functionality
    const searchInput = document.getElementById('imageSearchInput');
    searchInput.value = context === 'create' ? document.getElementById('createImages').value : '';
    searchInput.onkeyup = () => {
        const query = searchInput.value.trim();
        if (query && isValidUrl(query)) {
            // Show preview of entered URL
            pickerDiv.innerHTML = '';
            const item = document.createElement('div');
            item.className = 'image-grid-item';
            item.style.gridColumn = '1 / -1';
            item.onclick = () => selectImageFromGrid(query, item);
            
            const img = document.createElement('img');
            img.src = query;
            img.onerror = () => {
                item.style.opacity = '0.5';
                img.alt = 'Failed to load';
            };
            item.appendChild(img);
            pickerDiv.appendChild(item);
        }
    };
    
    const modal = new bootstrap.Modal(document.getElementById('imagePickerModal'));
    modal.show();
}

/**
 * Select image from grid
 */
function selectImageFromGrid(url, element) {
    // Remove previous selection
    document.querySelectorAll('.image-grid-item.selected').forEach(el => {
        el.classList.remove('selected');
    });
    
    // Select current
    element.classList.add('selected');
    selectedImageUrl = url;
}

/**
 * Confirm image selection
 */
function selectImage() {
    if (!selectedImageUrl) {
        showToast('Please select an image', 'error');
        return;
    }
    
    if (imagePickerContext === 'create') {
        document.getElementById('createImages').value = selectedImageUrl;
        updateImagePreview('createImages', 'createImagePreview');
    } else if (imagePickerContext === 'edit') {
        const currentImages = document.getElementById('editImages').value.trim();
        const newValue = currentImages 
            ? currentImages + '\n' + selectedImageUrl
            : selectedImageUrl;
        document.getElementById('editImages').value = newValue;
        updateImagePreview('editImages', 'editImagePreview');
    }
    
    const modal = bootstrap.Modal.getInstance(document.getElementById('imagePickerModal'));
    if (modal) modal.hide();
}

/**
 * Update image preview
 */
function updateImagePreview(inputId, previewId) {
    const input = document.getElementById(inputId);
    const preview = document.getElementById(previewId);
    
    const urls = input.value
        .split('\n')
        .map(url => url.trim())
        .filter(url => url !== '');
    
    if (urls.length > 0) {
        preview.innerHTML = urls.map((url, index) => `
            <div style="position: relative; display: inline-block; margin-right: 10px; margin-bottom: 10px;">
                <img src="${url}" class="image-preview" style="max-width: 150px; height: 150px; border-radius: 8px; object-fit: cover;" onerror="this.alt='Failed to load image'; this.style.opacity='0.5'">
                <button type="button" class="btn btn-sm btn-danger" style="position: absolute; top: 5px; right: 5px;" onclick="removeImageFromList('${inputId}', ${index})" title="Remove image">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `).join('');
    } else {
        preview.innerHTML = '';
    }
}

/**
 * Remove image from list
 */
function removeImageFromList(inputId, index) {
    const input = document.getElementById(inputId);
    const urls = input.value
        .split('\n')
        .map(url => url.trim())
        .filter(url => url !== '');
    
    urls.splice(index, 1);
    input.value = urls.join('\n');
    updateImagePreview(inputId, inputId === 'createImages' ? 'createImagePreview' : 'editImagePreview');
}

// Add event listeners for image input preview
document.addEventListener('DOMContentLoaded', () => {
    const createImagesInput = document.getElementById('createImages');
    if (createImagesInput) {
        createImagesInput.addEventListener('input', () => {
            updateImagePreview('createImages', 'createImagePreview');
        });
    }
    
    const editImagesInput = document.getElementById('editImages');
    if (editImagesInput) {
        editImagesInput.addEventListener('input', () => {
            updateImagePreview('editImages', 'editImagePreview');
        });
    }
});
