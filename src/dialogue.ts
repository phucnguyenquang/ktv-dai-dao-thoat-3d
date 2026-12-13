// One shuffle bag per situation, shared between replays, independent of the simulation seed.
const copy = {
  pick0:
    "Thẻ anh màu đen. Số dư cũng tối.|Anh bao hết. Trừ phần thanh toán.|Quẹt đi em. Nhẹ thôi, thẻ mượn.|Dây chuyền thật. Lời hứa thì chưa chắc.",
  pick1:
    "Tao hát miễn phí mà tụi nó vẫn tính tiền!|Tông này thấp quá. Nâng bàn lên!|Cho anh xin bài cuối thứ tám.|Anh chuyên hát bè. Bè nào đông anh theo.",
  pick2:
    "Tiền bạc là phù du. Chạy đi!|Anh có tiền mà. Em có bật lửa không?|Ví anh gập ba. Mở ra toàn ảnh thẻ.|Tài sản anh nằm hết trong mơ.",
  skill0:
    "Chuyển khoản chậm, chuyển làn lẹ!|Hạn mức còn đúng bốn giây!|Chân ga anh trả góp!|Dây vàng ơi, bám chắc!",
  skill1:
    "Mời cả phòng bịt tai!|Nốt này lên thẳng phường!|Ai tắt nhạc? Anh đang phiêu!|Tông của anh, tai của em!",
  skill2:
    "Tờ nào cũng mới. Mới cúng!|Tiền rơi, đừng soi mệnh giá!|Đủ cả nhà lầu xe hơi bằng giấy!|Lộc này xài sau nha!",
  npc3: "Anh lấy nhầm dép chồng em rồi!|Dép đôi, sao anh đi hai chiếc trái?|Mang lẹ! Chủ dép vừa tính tiền!|Đôi này chạy ba quán rồi, bền lắm!",
  npc4: "Anh ơi, đang live!|Cười lên, mẹ anh vừa thả tim!|Khoan bắt, em chưa gắn giỏ hàng!|Chín mắt xem, tám người đòi nợ!",
  npc5: "Anh vô sai tông từ kiếp trước.|Em bè trên. Anh bè ra ngoài giùm!|Đừng lên nữa, trần mới sửa!|Hát đôi mà sao ra ba tông?",
  npc6: "Đơn này giao tận nhà hay tận phường?|Nằm im, anh là dĩa ổi!|Hàng dễ vỡ. Nhất là lời hứa.|Phụ thu khách nặng tình nha!",
  npc7: "Ca đêm nha anh. Không có phụ cấp.|Cầm chổi cho ra dáng cổ đông!|Đừng chạy, nhân viên đi bộ!|Thử việc năm giây, nghỉ ngang luôn!",
  npc8: "Anh đứng lại, em còn trang hai!|Để em in phần mục lục!|Cuộn giấy này mới tới tiền đá!|Anh muốn tách bill hay tách nhóm?",
  enemy9:
    "Anh ơi, dép anh còn đây!|Anh ra xe từ hồi chưa có xe!|Anh ơi, lối đó không có ATM!|Để em xách ví giùm, nhẹ tênh!",
  enemy10:
    "Vé xe đâu anh đẹp trai?|Đi bộ mà bảo ra lấy xe?|Anh mặc áo vàng đứng lại! À, dây vàng!|Lúc vô đi chín người mà?",
  enemy11:
    "Em xuất hóa đơn công ty anh luôn nha?|Anh đọc mã số thuế trong lúc chạy đi!|Em cộng lại rồi. Còn thiếu hơn!|Mỗi bước anh đi em tính công tác phí!",
  item12:
    "Mic này còn pin. Anh thì hết.|Ai cầm mic người đó bao!|A lô, một hai… mất hút!|Rớt mic chứ đừng rớt giá!",
  item13:
    "Trái cây sáu trăm, ăn cả vỏ!|Một miếng ổi bằng ba tô phở!|Gói giùm anh hột dưa!|Chạy thì chạy, thơm phải chấm muối!",
  item14:
    "Nước tăng lực, nợ tăng theo!|Lon này chưa khui mà tính rồi!|Đủ sức chạy thêm hai phòng!|Tỉnh rồi. Ước gì chưa tỉnh!",
  item15:
    "Xin thêm đúng một đoạn điệp khúc!|Năm giây cũng tính tròn giờ!|Đồng hồ này chạy bằng niềm tin!|Em cộng giờ, anh cộng nợ!",
  item16:
    "Ai ăn chuối không mời?|Chân đi trước, người theo sau!|Sàn này có chế độ trượt!|Chuối miễn phí. Té tính riêng!",
  event0:
    "Tối vậy mà dây anh vẫn sáng!|Ai rút điện sạc điện thoại?|Bill vẫn in bằng pin dự phòng!|Đèn tắt, nghiệp còn!",
  event1:
    "Sinh nhật ai mà mời nguyên hẻm?|Bánh kem đâu? Anh trốn trong đó!|Thổi nến đi, đừng thổi còi!|Chúc em tuổi mới tự trả tiền!",
  event2:
    "Em lau sàn, anh lau nhà!|Đi nhẹ thôi, nền mới trả góp!|Trượt nghệ thuật, đáp tự do!|Chị ơi cho mượn cây lau làm thắng!",
  event3:
    "Mẹ hỏi sao thư viện có đèn xoay.|Đứa nào hát nhỏ cho mẹ ngủ!|Mẹ ơi con đang học nhóm!|Dạ tiếng trống trường đó mẹ!",
  event4:
    "DJ ơi, giảm bass tăng lương!|Nhạc lên, chân tự xin nghỉ!|Ai chỉnh tốc độ hai chấm không?|Quẩy luôn cả quầy thu ngân!",
  event5:
    "Sếp tới, ai cũng bận!|Đứng nghiêm, giấu dĩa xoài!|Chủ quán hỏi ai duyệt giảm giá!|Tự nhiên cả phòng chăm chỉ!",
  event6:
    "Chú Bảy chọn liên khúc 48 phút!|Chú nói một câu. Một câu vọng cổ.|Mic dính keo trong tay chú Bảy!|Quản lý bị bắt hát bè!",
  event7:
    "A lô, anh đang họp với đối tác!|Dạ công ty em họp có vũ đoàn.|Sếp ơi tắt cam, mạng em yếu!|Đối tác yêu cầu song ca!",
  event8:
    "Tháo pin điều khiển lắp vô!|Hết pin rồi mà sao còn nghe?|Mic im, cả xóm thở phào!|Giờ mới biết ai hát nhép!",
  event9:
    "Bài tôi đặt từ lúc còn độc thân!|Ủa, ai bấm ưu tiên mười lần?|Anh hát xong bài này từ hôm qua!|Hai anh chia nhau mỗi người một lời!",
  event10:
    "Khui trúng… quyền khui tiếp!|Nhặt nắp lẹ, đừng nhặt vỏ!|Trúng thưởng rồi, bill vẫn y nguyên!|Lần đầu có tiền vô tối nay!",
  event11:
    "Bài cuối thiệt. Thề bằng dép!|Ai đứng yên người đó trả!|Đèn xoay, sếp cũng xoay!|Nhảy đi, mai xem camera!",
  end0: "Xe tới rồi. Anh tài xế hỏi ai bao.|Ra tới đường mới nhớ xe để dưới hầm.|Ví còn nguyên. Từ đầu có gì đâu!|Nhóm chat vừa đổi tên thành Mất liên lạc.",
  end1: "Dép còn lại xin đi ở riêng.|Một chiếc lên xe, một chiếc lên phường.|Bên trái tự do. Bên phải ở lại.|Hân vừa đăng tin tìm chủ dép.",
  end2: "Thoát bill, dính lịch trực Tết.|Quẹt thẻ không được, quẹt công được.|Mai đi sớm mở cửa nha em!|Vừa ra cửa đã được thêm vào nhóm ca đêm.",
  end3: "Còn 3.736 cái ly nữa là hết nợ.|Khách VIP chuyển qua bồn VIP.|Chén đầu tay. Sự nghiệp bắt đầu.|Từ giọng ca vàng đến bàn tay nhăn.",
  end4: "Phòng tự gia hạn. Tình bạn thì không.|Quán tặng thêm giờ, ai mượn vậy?|Bạn bè về hết, máy vẫn chấm 100.|Sáng rồi. Em tính thêm điểm tâm nhé?",
  brawl:
    "Thành Long nhập hồn giữa phòng VIP!|Đập trước tính tiền sau!|Bàn kính này hơi giòn nha quán!|Quán gì mà đồ đạc mong manh quá!",
  npc_hit:
    "Ủa em xin lỗi, tay anh hơi dài!|Nhỡ tay trúng đào, bill tăng vùn vụt!|Chạy đi em ơi, anh trả góp sau!|Đang vội quá không kịp né!",
  breaker:
    "Cúp cầu dao xong thấy tương lai sáng hẳn!|Tiết kiệm điện cho quán nha sếp!|Tối thui mới hợp người ví mỏng!",
  speaker:
    "Rú một phát bay cả nóc KTV!|Loa này bass căng mà hơi dễ nổ!|Xin phép mượn dàn loa làm vũ khí!",
  dj:
    "DJ ơi lên nhạc cho cả quán quên đòi nợ!|Vinahouse căng đét, bảo vệ cũng lắc lư!|Quẩy đi các em, bill để anh tính sau!",
  zap:
    "Bia kết hợp điện: công nghệ xanh của đại gia!|Tê tái cả người lẫn hóa đơn!|Đứng trên vũng bia mà còn đòi thu tiền!",
  breach:
    "Xe đẩy mở cửa thay chìa khóa!|Giao hàng hỏa tốc tận mặt quản lý!|Cửa VIP này hơi yếu bản lề nha!",
  bluff:
    "Thẻ đen hạng bạch kim… của thư viện quận!|Anh là cổ đông ẩn danh, cho qua cái coi!|Cúi chào xong nhớ quên mặt anh nha!",
  delivery:
    "Trái cây bàn VIP tới rồi đây, đừng soi mặt em!|Phục vụ 5 sao, tiền tip trừ vô bill nha!|Bưng dĩa ổi đi ngang bảo vệ như người nhà!",
  radio2:
    "Alo Bảo vệ! Thằng mặc áo xịn vừa lao xuống Tầng 2!|Báo động Tầng 2! Khách VIP 303 mang theo 47 nghìn chạy rồi!|Đóng quầy Bar lại! Nó vừa sập cửa vô mặt anh!",
  radio1:
    "Alo Kế toán! Chặn cửa kính EXIT ngay, khách đang xuống Sảnh!|Thu ngân ơi in bill dự phòng đi, nó sắp ra tới đường rồi!|Báo động đỏ Tầng 1! Khóa cửa kính lại liền!",
  ko_enemy:
    "Cho nằm sàn đếm sao luôn!|Xỉu ngang giữa hành lang VIP!|Ngủ 1 phút dậy tính tiền tiếp nha sếp!|Đo ván tập một, để anh chạy trước!",
  ko_npc:
    "Xin lỗi em, anh đang vội trốn bill!|Cho em nghỉ giải lao 1 phút nha!|Nằm xuống nghỉ mệt xíu đi em ơi!",
  parry:
    "Gạt tay điêu luyện như phim Hồng Kông!|Phản đòn chuẩn từng mili giây!|Cướp dùi cui của bảo vệ luôn mới ghê!",
  kick:
    "Cú đá Thành Long phá nát cánh cửa!|Đạp bay cả hóa đơn lẫn nhân viên!|Cửa này bản lề yếu quá quán ơi!",
  finisher:
    "Đòn chốt bill quá mượt! Hồi máu ngay!|Hạ đo ván chuẩn điện ảnh Sài Gòn!|Chụp lại tấm CCTV này liền!",
  disco:
    "Rụng nguyên quả cầu Disco 10 triệu!|Đèn sân khấu sập luôn rồi sếp ơi!|Chơi lớn rớt trần quán luôn!",
  hype:
    "CHÁY PHỐ RỒI! VINAHOUSE TỚI BẾN!|Lên nóc nhà! Không ai cản nổi đại gia 47K!",
};
export type Cue = keyof typeof copy;
export const dialogueCount = new Set(
  Object.values(copy).flatMap((s) => s.split("|")),
).size;
const bags = new Map<string, string[]>(),
  previous = new Map<string, string>();
export function joke(key: string) {
  const pool = copy[key as Cue];
  if (!pool) return "";
  let bag = bags.get(key);
  if (!bag?.length) {
    bag = pool.split("|");
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    if (bag.at(-1) === previous.get(key)) bag.unshift(bag.pop()!);
    bags.set(key, bag);
  }
  const next = bag.pop()!;
  previous.set(key, next);
  return next;
}
