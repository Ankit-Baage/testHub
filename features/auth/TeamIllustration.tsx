export function TeamIllustration({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 520 220"
      role="img"
      aria-label="A small team sharing ideas around a project board in a calm, colorful landscape."
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="team-sky" x1="260" y1="0" x2="260" y2="220" gradientUnits="userSpaceOnUse">
          <stop stopColor="#B9D9E7" stopOpacity=".48" />
          <stop offset="1" stopColor="#D5E9D2" stopOpacity=".16" />
        </linearGradient>
        <linearGradient id="team-hill" x1="260" y1="115" x2="260" y2="220" gradientUnits="userSpaceOnUse">
          <stop stopColor="#8BC5A0" />
          <stop offset="1" stopColor="#4E9B7B" />
        </linearGradient>
        <linearGradient id="team-screen" x1="260" y1="119" x2="260" y2="175" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EEF6FF" />
          <stop offset="1" stopColor="#DCE8F7" />
        </linearGradient>
      </defs>

      <rect x="4" y="4" width="512" height="212" rx="25" fill="url(#team-sky)" stroke="#fff" strokeOpacity=".18" />
      <circle cx="434" cy="57" r="25" fill="#F9C66B" fillOpacity=".94" />
      <circle cx="434" cy="57" r="35" stroke="#F9C66B" strokeOpacity=".2" />
      <path d="M4 143C60 117 111 126 165 146C216 164 265 157 314 132C374 102 435 117 516 144V216H4V143Z" fill="#77B99B" fillOpacity=".62" />
      <path d="M4 165C76 145 124 157 186 174C251 191 321 171 371 151C424 129 469 145 516 162V216H4V165Z" fill="url(#team-hill)" />

      <path d="M64 68C66 60 76 57 83 61C88 50 105 49 112 60C121 57 131 64 130 73H65C63 72 63 70 64 68Z" fill="#fff" fillOpacity=".84" />
      <path d="M342 84C344 78 351 75 358 78C363 68 378 68 383 79C392 77 399 82 400 89H343C341 88 341 86 342 84Z" fill="#fff" fillOpacity=".68" />
      <path d="M158 42L161 48L167 51L161 54L158 60L155 54L149 51L155 48L158 42Z" fill="#F9C66B" />
      <circle cx="192" cy="72" r="2.5" fill="#fff" fillOpacity=".75" />
      <circle cx="310" cy="51" r="2" fill="#fff" fillOpacity=".8" />

      <rect x="54" y="91" width="68" height="40" rx="9" fill="#fff" fillOpacity=".92" />
      <rect x="63" y="100" width="14" height="14" rx="4" fill="#E5E3FF" />
      <path d="M67 107L70 110L75 104" stroke="#4F46E5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="83" y="101" width="29" height="4" rx="2" fill="#78909C" fillOpacity=".55" />
      <rect x="83" y="109" width="22" height="3" rx="1.5" fill="#A5C8D1" />
      <rect x="397" y="107" width="68" height="40" rx="9" fill="#fff" fillOpacity=".9" />
      <circle cx="411" cy="120" r="7" fill="#FCE7CF" />
      <path d="M408 120L410 122L414 117" stroke="#D97834" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="423" y="115" width="31" height="4" rx="2" fill="#78909C" fillOpacity=".55" />
      <rect x="423" y="123" width="23" height="3" rx="1.5" fill="#A5C8D1" />

      <path d="M145 172H376" stroke="#386E5C" strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" />
      <path d="M220 121C220 117 223 114 227 114H293C297 114 300 117 300 121V163H220V121Z" fill="url(#team-screen)" stroke="#D9E7F2" strokeWidth="2" />
      <rect x="230" y="124" width="60" height="29" rx="4" fill="#fff" />
      <rect x="236" y="130" width="15" height="3" rx="1.5" fill="#4F46E5" />
      <rect x="236" y="137" width="37" height="2.5" rx="1.25" fill="#BED1DD" />
      <rect x="236" y="143" width="28" height="2.5" rx="1.25" fill="#BED1DD" />
      <circle cx="281" cy="134" r="5" fill="#F9C66B" />
      <path d="M213 164H307L299 170H221L213 164Z" fill="#EAF1F5" stroke="#D9E7F2" strokeWidth="1.5" strokeLinejoin="round" />

      <circle cx="186" cy="116" r="10" fill="#D99068" />
      <path d="M176 115C177 106 184 102 191 105C195 107 197 111 196 115C192 112 186 110 180 111L176 115Z" fill="#263A53" />
      <path d="M167 151C168 135 176 127 186 127C197 127 204 136 205 151L200 163H171L167 151Z" fill="#F2A96F" />
      <path d="M198 142L216 151" stroke="#D99068" strokeWidth="6" strokeLinecap="round" />

      <circle cx="334" cy="116" r="10" fill="#A96B4D" />
      <path d="M324 114C325 104 332 101 340 104C345 106 347 110 346 115C341 111 334 110 328 112L324 114Z" fill="#293A51" />
      <path d="M315 151C316 136 323 127 334 127C345 127 352 136 353 151L349 163H319L315 151Z" fill="#A5C8D1" />
      <path d="M320 143L302 151" stroke="#A96B4D" strokeWidth="6" strokeLinecap="round" />

      <path d="M130 178C132 168 136 163 141 160C144 167 143 173 140 178M389 181C390 170 395 164 401 161C404 170 402 176 399 181" stroke="#E5F0C6" strokeWidth="3" strokeLinecap="round" />
      <path d="M139 179C145 173 149 173 153 176M397 181C404 175 409 176 412 179" stroke="#B7D999" strokeWidth="3" strokeLinecap="round" />
      <circle cx="137" cy="159" r="3" fill="#F9C66B" />
      <circle cx="400" cy="160" r="3" fill="#F9C66B" />
    </svg>
  );
}
