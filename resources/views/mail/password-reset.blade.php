<p>Halo {{ $user->name }},</p>
<p>Ada permintaan reset password untuk akun ini. Klik link berikut untuk membuat password baru (berlaku 1 jam):</p>
<p><a href="{{ $resetUrl }}">{{ $resetUrl }}</a></p>
<p>Kalau kamu tidak meminta ini, abaikan saja email ini.</p>
