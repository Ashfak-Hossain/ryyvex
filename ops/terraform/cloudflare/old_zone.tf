# echoandaura.com, the old domain (ADR-092). It only redirects to ryyvex.org,
# until the domain expires on 2027-09-18. R6 removed everything else: the
# dashboard address, the docs project, SES, Email Routing and the site's rules.
#
# prevent_destroy on the redirect, its root and www records, the three no-mail
# records, the Search Console record and DNSSEC, so that each is removed on
# purpose and never by a slip.

locals {
  zone = "echoandaura.com"

  # The old server is gone, and its host can give its IP to another customer.
  # A record left there would let them serve a fake ticket site on this name,
  # with a real certificate, and receive what is sent to the old dashboard.
  # 192.0.2.1 is reserved for documentation (RFC 5737), so nobody can own it.
  # Visitors to the site never get there: the redirect to ryyvex.org (below)
  # answers first, as long as these records stay proxied.
  parked_ip = "192.0.2.1"
}

# --- The site -----------------------------------------------------------

# No site here any more: it moved to ryyvex.org (ADR-092).
resource "cloudflare_dns_record" "a_root" {
  zone_id = var.cloudflare_zone_id
  name    = local.zone
  type    = "A"
  content = local.parked_ip
  ttl     = 1
  proxied = true

  lifecycle {
    prevent_destroy = true
  }
}

resource "cloudflare_dns_record" "cname_www" {
  zone_id = var.cloudflare_zone_id
  name    = "www.${local.zone}"
  type    = "CNAME"
  content = local.zone
  ttl     = 1
  proxied = true

  lifecycle {
    prevent_destroy = true
  }
}

# The docs moved to docs.ryyvex.org; this name only redirects there (below).
# It pointed at the old Pages project until R6 deleted that project.
#
# No prevent_destroy: a record can't change type in place, so R6 replaced the
# CNAME with this A record, and prevent_destroy would refuse that. Keeping
# the address (moved, below) makes Terraform delete the CNAME before it
# creates the A; side by side, Cloudflare refuses the pair.
resource "cloudflare_dns_record" "a_docs" {
  zone_id = var.cloudflare_zone_id
  name    = "docs.${local.zone}"
  type    = "A"
  content = local.parked_ip
  ttl     = 1
  proxied = true
}

moved {
  from = cloudflare_dns_record.cname_docs[0]
  to   = cloudflare_dns_record.a_docs
}

# --- Mail: this domain sends and receives none --------------------------
# Since R6 nothing sends from echoandaura.com and Email Routing is off. These
# three tell other servers so, which stops anyone forging mail in the old
# name to people who still trust it. DNS only, like every mail record.

# Null MX (RFC 7505): the domain accepts no mail.
resource "cloudflare_dns_record" "mx_null" {
  zone_id  = var.cloudflare_zone_id
  name     = local.zone
  type     = "MX"
  content  = "."
  priority = 0
  ttl      = 1
  proxied  = false

  lifecycle {
    prevent_destroy = true
  }
}

# No server may send as this domain.
resource "cloudflare_dns_record" "txt_spf_root" {
  zone_id = var.cloudflare_zone_id
  name    = local.zone
  type    = "TXT"
  content = "\"v=spf1 -all\""
  ttl     = 1
  proxied = false

  lifecycle {
    prevent_destroy = true
  }
}

# Receivers reject what fails SPF and DKIM, which is everything. No rua:
# nothing receives mail here any more.
resource "cloudflare_dns_record" "txt_dmarc" {
  zone_id = var.cloudflare_zone_id
  name    = "_dmarc.${local.zone}"
  type    = "TXT"
  content = "\"v=DMARC1; p=reject;\""
  ttl     = 1
  proxied = false

  lifecycle {
    prevent_destroy = true
  }
}

# --- Search engines (ADR-042) -------------------------------------------

# Google Search Console's proof of ownership; Bing imported from it.
# Deleting it drops Search Console access.
resource "cloudflare_dns_record" "txt_google_site_verification" {
  zone_id = var.cloudflare_zone_id
  name    = local.zone
  type    = "TXT"
  content = "\"google-site-verification=S3DYisjK96_Pj68G62eYa0CZZ3q8k8pM1_e4FaRmDWU\""
  ttl     = 3600
  proxied = false

  lifecycle {
    prevent_destroy = true
  }
}

# --- Zone settings ----------------------------------------------------------

# Must stay off: when on, Cloudflare rewrites addresses in the HTML and
# injects a decoder script. Our CSP blocks the script and React hydration
# fails on every page (#418). It hid nothing anyway.
resource "cloudflare_zone_setting" "email_obfuscation" {
  zone_id    = var.cloudflare_zone_id
  setting_id = "email_obfuscation"
  value      = "off"
}

# Signs our DNS answers so nobody can forge them on the way to a visitor.
# The registrar is Cloudflare, so the DS record is published for us.
# Destroying this resource switches DNSSEC off; hence prevent_destroy.
resource "cloudflare_zone_dnssec" "this" {
  zone_id = var.cloudflare_zone_id
  status  = "active"

  lifecycle {
    prevent_destroy = true
  }
}

# --- Redirect to ryyvex.org -------------------------------------------------

# The old site and docs go to the same path on the new ones, permanently (301),
# query string kept, until the domain expires on 2027-09-18. The records above
# must stay proxied, or these rules never see the request.
resource "cloudflare_ruleset" "redirect" {
  zone_id = var.cloudflare_zone_id
  name    = "default"
  kind    = "zone"
  phase   = "http_request_dynamic_redirect"

  rules = [
    {
      ref         = "1285be0cf6e547c7ab541a8dd1a79b2d"
      description = "the site moved to ryyvex.org"
      expression  = "(http.host in {\"echoandaura.com\" \"www.echoandaura.com\"})"
      action      = "redirect"
      action_parameters = {
        from_value = {
          status_code           = 301
          preserve_query_string = true
          target_url = {
            expression = "concat(\"https://ryyvex.org\", http.request.uri.path)"
          }
        }
      }
      enabled = true
    },
    {
      ref         = "docs_moved_to_ryyvex"
      description = "the docs moved to docs.ryyvex.org"
      expression  = "(http.host eq \"docs.echoandaura.com\")"
      action      = "redirect"
      action_parameters = {
        from_value = {
          status_code           = 301
          preserve_query_string = true
          target_url = {
            expression = "concat(\"https://docs.ryyvex.org\", http.request.uri.path)"
          }
        }
      }
      enabled = true
    },
  ]

  lifecycle {
    prevent_destroy = true
  }
}
