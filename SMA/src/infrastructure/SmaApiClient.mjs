export class SmaApiClient {
  constructor(url, {fetchImpl = fetch, timeoutMs = 15000} = {}) {
    this.url = url; this.fetch = fetchImpl; this.timeoutMs = timeoutMs; this.token = undefined;
  }
  setToken(token) { this.token = token; }
  clearToken() { this.token = undefined; }
  async request(path, method = 'GET', body) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetch(this.url + path, {method, signal: controller.signal,
        headers: {...(this.token ? {Authorization: 'Bearer ' + this.token} : {}), ...(body ? {'Content-Type': 'application/json'} : {})},
        body: body ? JSON.stringify(body) : undefined});
      const data = await response.json();
      if (!response.ok) throw Object.assign(Error(data.error || 'Không thể xử lý yêu cầu.'), {status: response.status});
      return data;
    } catch (error) {
      if (error.status) throw error;
      throw Error(path === '/orders' ? 'Chưa xác định được kết quả tạo đơn. Tải lại danh sách đơn trước khi thử lại.' : 'Không kết nối được máy chủ SMA. Kiểm tra địa chỉ và mạng Wi-Fi.');
    } finally { clearTimeout(timer); }
  }
}
