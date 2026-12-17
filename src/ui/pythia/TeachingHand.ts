export function teachingHand(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.25);
  ctx.fillStyle = '#ffedcd';
  ctx.strokeStyle = '#725e40';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#19231466';
  ctx.shadowBlur = 7;
  ctx.beginPath();
  ctx.moveTo(-10, 26);
  ctx.lineTo(-17, 5);
  ctx.quadraticCurveTo(-16, -4, -9, 3);
  ctx.lineTo(-4, 10);
  ctx.lineTo(-4, -24);
  ctx.quadraticCurveTo(2, -34, 8, -24);
  ctx.lineTo(9, -4);
  ctx.quadraticCurveTo(18, -12, 21, 0);
  ctx.quadraticCurveTo(30, -7, 31, 5);
  ctx.quadraticCurveTo(41, 0, 40, 13);
  ctx.lineTo(35, 34);
  ctx.lineTo(-4, 37);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
