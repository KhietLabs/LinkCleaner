# KhietLabs LinkCleaner

**Free desktop extension for Chrome and Microsoft Edge** · English and Vietnamese

Preview a link before you share it. Remove common tracking parameters, inspect supported redirects or keep the original address. Add an exact host to exceptions to leave its links untouched. LinkCleaner runs locally and only opens a destination when you choose **Open**.

**[Install on Microsoft Edge](https://microsoftedge.microsoft.com/addons/detail/ndahmckhcgojhiiikgcahkmpdkmkpjmi)** · [Help](https://khietlabs.github.io/linkcleaner/) · [Privacy](https://khietlabs.github.io/linkcleaner/privacy.html)

**[Download LinkCleaner 0.1.1 ZIP](https://github.com/KhietLabs/LinkCleaner/releases/download/v0.1.1/LinkCleaner-0.1.1.zip)** · [Release notes](CHANGELOG.md) · [Hướng dẫn tiếng Việt](https://khietlabs.github.io/linkcleaner/vi.html)

<a href="https://khietlabs.github.io/linkcleaner/"><img src="https://khietlabs.github.io/linkcleaner.png" width="390" alt="Preview the destination and compare the original link with the cleaned URL. Vietnamese interface."></a>

## Install from Microsoft Edge Add-ons

Open the [KhietLabs LinkCleaner listing](https://microsoftedge.microsoft.com/addons/detail/ndahmckhcgojhiiikgcahkmpdkmkpjmi), choose **Get** and review the permissions. If you already use an unpacked copy, avoid running two copies. Settings from a different installation may stay separate.

Trên Microsoft Edge, mở trang tiện ích KhietLabs LinkCleaner ở trên, chọn **Tải** và kiểm tra các quyền. Nếu đang dùng bản cài thủ công, tránh bật cả hai bản cùng lúc. Cài đặt của hai bản có thể khác nhau.

## Manual ZIP installation for Chrome or Edge

1. Download **LinkCleaner-0.1.1.zip** under release assets. The automatically generated source archives contain documentation only.
2. Extract the ZIP to a new folder you intend to keep. Locate the directory containing `manifest.json`.
3. In Chrome open `chrome://extensions`. In Edge open `edge://extensions`. If your browser permits local extensions, turn on **Developer mode**, select **Load unpacked** and choose that directory. Only load software you trust. Respect managed browser restrictions.
4. Open the extension toolbar on an HTTP or HTTPS page. Review the proposed result and select **Copy**. For a first test, paste `https://example.org/read?id=7&utm_source=demo#top`. The result should be `https://example.org/read?id=7#top`.

This is a manual install, with no automatic updates or store signing. Keep the folder in place. For an update, close the extension, extract the new version into the same directory and reload it in the extensions page. Remove it from that page to uninstall. Tested on Windows with Chrome 158 and Edge 158.

Recognized signed and authentication links are preserved. The list is incomplete. Check links before opening or sharing, especially redirects. The extension does not verify that a destination is trustworthy.

## Cài đặt và sử dụng

Tải miễn phí **LinkCleaner-0.1.1.zip** trong mục **Assets** của [bản phát hành](https://github.com/KhietLabs/LinkCleaner/releases/latest). Giải nén vào một thư mục cố định. Hai gói mã nguồn GitHub tạo tự động chỉ chứa tài liệu.

Mở `chrome://extensions` hoặc `edge://extensions`. Nếu trình duyệt cho phép, bật chế độ dành cho nhà phát triển, chọn tải tiện ích đã giải nén rồi chọn thư mục chứa `manifest.json`. Đây là bản cài thủ công và không tự cập nhật.

Mở tiện ích trên thanh công cụ hoặc nhấp phải vào một liên kết. Kiểm tra các tham số bị bỏ và địa chỉ đích trước khi sao chép. Chọn **Dùng bản gốc** nếu liên kết cần giữ nguyên. Tiện ích không xác nhận mức độ an toàn của trang đích.

[Hỗ trợ](https://khietlabs.github.io/linkcleaner/) · [Quyền riêng tư](https://khietlabs.github.io/linkcleaner/privacy.html) · [khietlabs@gmail.com](mailto:khietlabs@gmail.com)

## Package verification

SHA-256 for LinkCleaner-0.1.1.zip

`a520a6ac7039fec039334d7ba760e4fe48dc2ab58ad380d7a802a2d33d17320d`

Copyright © 2026 KhietLabs. All rights reserved. Free to install and use.

[KhietLabs catalog](https://khietlabs.github.io/) · [Danh mục sản phẩm](https://khietlabs.github.io/vi.html)
