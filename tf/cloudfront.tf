data "aws_cloudfront_origin_request_policy" "Managed-AllViewerExceptHostHeader" {
  name = "Managed-AllViewerExceptHostHeader"
}
data "aws_cloudfront_cache_policy" "Managed-CachingDisabled" {
  name = "Managed-CachingDisabled"
}
data "aws_cloudfront_cache_policy" "Managed-CachingOptimized" {
  name = "Managed-CachingOptimized"
}

# Sends a page load of a ui/ SPA path to UiShellsController, as the ui/ dev server does. A path
# the SPA does not render yet keeps its HAML page. Generated from ui/src/routes/paths.ts.
resource "aws_cloudfront_function" "ui_router" {
  count = var.enable_cloudfront && var.enable_ui ? 1 : 0

  provider = aws.cloudfront

  name    = "sponsor-app-ui-router-${var.name}"
  runtime = "cloudfront-js-2.0"
  comment = "Routes page loads of SPA paths to the SPA's index.html"
  publish = true
  code    = file("${path.module}/cloudfront_ui_router.js")
}

# PublicService, whose answers depend on the request message alone. Neither cookies nor headers
# reach the origin, so no visitor's session can shape an answer another is served.
resource "aws_cloudfront_cache_policy" "public_rpc" {
  count = var.enable_cloudfront && var.enable_ui ? 1 : 0

  provider = aws.cloudfront

  name        = "sponsor-app-public-rpc-${var.name}"
  comment     = "PublicService RPCs, keyed by the request message"
  min_ttl     = 0
  default_ttl = 0
  max_ttl     = 3600

  parameters_in_cache_key_and_forwarded_to_origin {
    enable_accept_encoding_brotli = true
    enable_accept_encoding_gzip   = true

    cookies_config {
      cookie_behavior = "none"
    }
    headers_config {
      header_behavior = "none"
    }
    query_strings_config {
      query_string_behavior = "all"
    }
  }
}

resource "aws_cloudfront_distribution" "main" {
  count = var.enable_cloudfront ? 1 : 0

  provider = aws.cloudfront

  comment = var.cloudfront_comment != "" ? var.cloudfront_comment : "sponsor-app"

  enabled         = true
  is_ipv6_enabled = true
  http_version    = "http2and3"
  price_class     = "PriceClass_All"

  aliases = [var.app_domain]

  viewer_certificate {
    acm_certificate_arn            = var.certificate_arn
    cloudfront_default_certificate = false
    iam_certificate_id             = null
    minimum_protocol_version       = "TLSv1.2_2021"
    ssl_support_method             = "sni-only"
  }

  dynamic "logging_config" {
    for_each = var.cloudfront_log_bucket != "" ? [1] : []
    content {
      bucket          = var.cloudfront_log_bucket
      include_cookies = false
      prefix          = var.cloudfront_log_prefix
    }
  }

  origin {
    origin_id           = "functionurl"
    domain_name         = replace(replace(aws_lambda_function_url.app[0].function_url, "https://", ""), "/", "")
    origin_path         = null
    connection_attempts = 3
    connection_timeout  = 10
    custom_header {
      name  = "x-forwarded-host"
      value = var.app_domain
    }
    custom_header {
      name  = "x-origin-verify"
      value = random_bytes.cloudfront_verify.base64
    }
    custom_origin_config {
      http_port                = 80
      https_port               = 443
      origin_read_timeout      = 30
      origin_keepalive_timeout = 5
      origin_protocol_policy   = "https-only"
      origin_ssl_protocols     = ["TLSv1.2"]
    }
  }

  # PublicService RPCs, by GET only as each is free of side effects. Ahead of the other RPCs.
  dynamic "ordered_cache_behavior" {
    for_each = var.enable_ui ? [1] : []
    content {
      target_origin_id = "functionurl"
      path_pattern     = "/rubykaigi.sponsor_app.PublicService/*"
      allowed_methods  = ["GET", "HEAD"]
      cached_methods   = ["GET", "HEAD"]

      compress               = true
      cache_policy_id        = aws_cloudfront_cache_policy.public_rpc[0].id
      viewer_protocol_policy = "redirect-to-https"
    }
  }

  # Connect RPCs. Lambda function URLs reject a Host other than their own, hence ExceptHostHeader;
  # every other header passes, as Connect-Protocol-Version, Connect-Timeout-Ms and Sec-Fetch-Site
  # must.
  dynamic "ordered_cache_behavior" {
    for_each = var.enable_ui ? [1] : []
    content {
      target_origin_id = "functionurl"
      path_pattern     = "/rubykaigi.sponsor_app.*"
      allowed_methods  = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
      cached_methods   = ["GET", "HEAD"]

      compress                 = true
      cache_policy_id          = data.aws_cloudfront_cache_policy.Managed-CachingDisabled.id
      origin_request_policy_id = data.aws_cloudfront_origin_request_policy.Managed-AllViewerExceptHostHeader.id
      viewer_protocol_policy   = "redirect-to-https"
    }
  }

  # The SPA's assets, under hashed names.
  dynamic "ordered_cache_behavior" {
    for_each = var.enable_ui ? [1] : []
    content {
      target_origin_id = "functionurl"
      path_pattern     = "/_ui/assets/*"
      allowed_methods  = ["GET", "HEAD"]
      cached_methods   = ["GET", "HEAD"]

      compress               = true
      cache_policy_id        = data.aws_cloudfront_cache_policy.Managed-CachingOptimized.id
      viewer_protocol_policy = "redirect-to-https"
    }
  }

  ordered_cache_behavior {
    target_origin_id = "functionurl"
    path_pattern     = "/vite/*"
    allowed_methods  = ["GET", "HEAD"]
    cached_methods   = ["GET", "HEAD"]

    #origin_request_policy_id = data.aws_cloudfront_origin_request_policy.Managed-AllViewerExceptHostHeader.id

    compress               = true
    cache_policy_id        = data.aws_cloudfront_cache_policy.Managed-CachingOptimized.id
    viewer_protocol_policy = "redirect-to-https"
  }

  ordered_cache_behavior {
    target_origin_id = "functionurl"
    path_pattern     = "/"
    allowed_methods  = ["GET", "HEAD"]
    cached_methods   = ["GET", "HEAD"]

    compress               = true
    viewer_protocol_policy = "redirect-to-https"

    min_ttl     = 0
    default_ttl = 0
    max_ttl     = 3600

    dynamic "function_association" {
      for_each = var.enable_ui ? [1] : []
      content {
        event_type   = "viewer-request"
        function_arn = aws_cloudfront_function.ui_router[0].arn
      }
    }

    forwarded_values {
      headers                 = ["CloudFront-Viewer-Country"]
      query_string            = true
      query_string_cache_keys = []
      cookies {
        forward           = "whitelist"
        whitelisted_names = ["__Host-rk-sponsorapp2-hl", "__Host-rk-sponsorapp2-sess"]
      }
    }
  }

  default_cache_behavior {
    target_origin_id = "functionurl"
    allowed_methods  = ["DELETE", "GET", "HEAD", "OPTIONS", "PATCH", "POST", "PUT"]
    cached_methods   = ["GET", "HEAD"]

    compress = true

    min_ttl     = 0
    default_ttl = 0
    max_ttl     = 31536000

    viewer_protocol_policy = "redirect-to-https"

    dynamic "function_association" {
      for_each = var.enable_ui ? [1] : []
      content {
        event_type   = "viewer-request"
        function_arn = aws_cloudfront_function.ui_router[0].arn
      }
    }

    forwarded_values {
      headers                 = ["x-csrf-token", "User-Agent", "Origin", "CloudFront-Viewer-Country"]
      query_string            = true
      query_string_cache_keys = []
      cookies {
        forward           = "whitelist"
        whitelisted_names = ["__Host-rk-sponsorapp2-sess", "__Host-rk-sponsorapp2-hl"]
      }
    }
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }
}

resource "random_bytes" "cloudfront_verify" {
  length = 32
}
resource "aws_ssm_parameter" "cloudfront_verify" {
  name  = "${var.ssm_parameter_prefix}X_CLOUDFRONT_VERIFY"
  type  = "SecureString"
  value = random_bytes.cloudfront_verify.base64
}
