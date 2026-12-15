Halo {{ $user->name }},

Akun Anda di AGSATU Task Manager sudah dibuat{{ $roleLabel !== '' ? ' dengan role '.$roleLabel : '' }}.

Klik tautan berikut untuk memverifikasi email dan membuat password Anda (berlaku {{ $expiresDays }} hari):
{{ $verifyUrl }}

Jika Anda tidak merasa dibuatkan akun, abaikan saja email ini.
