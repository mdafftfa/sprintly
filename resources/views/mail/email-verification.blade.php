<p>Halo {{ $user->name }},</p>
<p>Akun Anda di AGSATU Task Manager sudah dibuat{{ $roleLabel !== '' ? ' dengan role '.$roleLabel : '' }}.</p>
<p>Klik tautan berikut untuk memverifikasi email dan membuat password Anda (berlaku {{ $expiresDays }} hari):</p>
<p><a href="{{ $verifyUrl }}">{{ $verifyUrl }}</a></p>
<p>Jika Anda tidak merasa dibuatkan akun, abaikan saja email ini.</p>
