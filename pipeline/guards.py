"""Safety for the public backend: fetch only public https URLs with size and time
caps, and scrub API keys out of anything that could reach a log or a response."""
import ipaddress, re, socket, urllib.error, urllib.parse, urllib.request

MAX_FETCH_BYTES = 20 * 1024 * 1024
FETCH_TIMEOUT = 30


class FetchError(ValueError):
    pass


def scrub(text, *keys):
    """Remove the given keys and anything that looks like a bearer token or API key."""
    s = str(text)
    for k in keys:
        if k and len(k) >= 6:
            s = s.replace(k, "[key removed]")
    s = re.sub(r"(?i)(bearer\s+)[A-Za-z0-9._\-]{8,}", r"\1[key removed]", s)
    s = re.sub(r"\b(sk|subq|key)[-_][A-Za-z0-9_\-]{12,}", "[key removed]", s)
    return s


def public_ip(ip):
    a = ipaddress.ip_address(ip)
    if a.version == 6 and a.ipv4_mapped:
        a = a.ipv4_mapped
    return a.is_global and not (a.is_private or a.is_loopback or a.is_link_local or a.is_multicast or a.is_reserved or a.is_unspecified)


def check_url(url, resolve=socket.getaddrinfo):
    """Reject anything but https to a host whose every address is public."""
    try:
        p = urllib.parse.urlsplit(url)
    except ValueError:
        raise FetchError("That link is not a valid URL.")
    if p.scheme != "https":
        raise FetchError("Only https links are allowed.")
    if not p.hostname or p.username or p.password:
        raise FetchError("That link has no usable host.")
    if p.port not in (None, 443):
        raise FetchError("Links must use the standard https port.")
    try:
        infos = resolve(p.hostname, 443, proto=socket.IPPROTO_TCP)
    except (socket.gaierror, UnicodeError):
        raise FetchError(f"Could not find the host {p.hostname}.")
    ips = {i[4][0] for i in infos}
    if not ips or not all(public_ip(ip) for ip in ips):
        raise FetchError("Links to private or internal addresses are not allowed.")
    return url


class _Redirects(urllib.request.HTTPRedirectHandler):
    max_redirections = 5

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        check_url(urllib.parse.urljoin(req.full_url, newurl))
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def read_capped(resp, cap=MAX_FETCH_BYTES):
    n = resp.headers.get("Content-Length") if getattr(resp, "headers", None) else None
    if n and n.isdigit() and int(n) > cap:
        raise FetchError(f"The file is larger than {cap // (1024 * 1024)} MB.")
    data = resp.read(cap + 1)
    if len(data) > cap:
        raise FetchError(f"The file is larger than {cap // (1024 * 1024)} MB.")
    return data


def safe_get(url, cap=MAX_FETCH_BYTES, timeout=FETCH_TIMEOUT):
    check_url(url)
    opener = urllib.request.build_opener(_Redirects)
    req = urllib.request.Request(url, headers={"User-Agent": "holdover/0.2"})
    try:
        with opener.open(req, timeout=timeout) as r:
            return read_capped(r, cap), r.headers.get("Content-Type", "")
    except FetchError:
        raise
    except urllib.error.HTTPError as e:
        raise FetchError(f"The link returned HTTP {e.code}.")
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        raise FetchError(f"Could not download the link ({type(e).__name__}).")
